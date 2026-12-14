"""Same-origin workbook and progress service. Requires Python 3.10+."""
import argparse
import base64
import contextlib
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import time
import unicodedata
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
SECTIONS = CATALOG["sections"]
TUTORIAL_PLANS = CATALOG["tutorialPlans"]
LESSONS = CATALOG["lessons"]
ROUTES = {step["r"] for section in LESSONS for step in section} - {""}
MAX_BODY = 8 * 1024 * 1024
SESSION_SECONDS = 14 * 86400
LOCK_AFTER = 5
TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
WRONG_CREDENTIALS = "Check your username and password."
ADMIN_OWNER = "$admin"
STUDENTS_TABLE = (
    "CREATE TABLE students(id INTEGER PRIMARY KEY, classroom INTEGER NOT NULL REFERENCES classes(id),"
    " code TEXT NOT NULL, username TEXT, username_key TEXT UNIQUE, password TEXT,"
    " must_change INTEGER NOT NULL DEFAULT 1, failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER,"
    " progress TEXT, revision INTEGER NOT NULL DEFAULT 0, saved_at INTEGER,"
    " UNIQUE(classroom, code))"
)
SCHEMA = """
CREATE TABLE IF NOT EXISTS teachers(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, secret TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS site_admin(id INTEGER PRIMARY KEY CHECK (id=1), credential TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY, teacher INTEGER NOT NULL REFERENCES teachers(id), label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT NOT NULL, account INTEGER NOT NULL, expires INTEGER NOT NULL);
"""


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def b64(raw):
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def unb64(value):
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def clean_username(value):
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", value)).strip()


def username_key(value):
    return clean_username(value).lower()


def valid_username(value):
    name = clean_username(value)
    return 2 <= len(name) <= 40 and not re.search(r"[\x00-\x1f\x7f]", name)


def temp_password(length=10):
    limit = 256 - (256 % len(TEMP_ALPHABET))
    out = []
    while len(out) < length:
        for byte in secrets.token_bytes(length):
            if byte < limit and len(out) < length:
                out.append(TEMP_ALPHABET[byte % len(TEMP_ALPHABET)])
    return "".join(out)


def hash_password(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${b64(salt)}${b64(derived)}"


def verify_password(password, stored):
    try:
        scheme, n, r, p, salt, expected = str(stored).split("$")
        n, r, p = int(n), int(r), int(p)
        if scheme != "scrypt" or not (1024 <= n <= 1048576 and 1 <= r <= 32 and 1 <= p <= 16):
            return False
        raw = unb64(expected)
        if not 0 < len(raw) <= 64:
            return False
        derived = hashlib.scrypt(password.encode(), salt=unb64(salt), n=n, r=r, p=p, dklen=len(raw))
        return hmac.compare_digest(raw, derived)
    except (ValueError, TypeError):
        return False


def lock_seconds(failed):
    return min(60 * 2 ** (failed - LOCK_AFTER), 3600)


_PLACEHOLDER_HASH = None


def spend_time_on_unknown_user(password):
    global _PLACEHOLDER_HASH
    if _PLACEHOLDER_HASH is None:
        _PLACEHOLDER_HASH = hash_password(secrets.token_urlsafe(24))
    verify_password(password, _PLACEHOLDER_HASH)


def check_new_password(password, username):
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        raise HttpError(400, "Use a password with 8 to 128 characters.")
    if password.strip() != password:
        raise HttpError(400, "Remove the spaces at the start or end of your password.")
    if username_key(password) == username_key(username):
        raise HttpError(400, "Choose a password that is different from your username.")


@contextlib.contextmanager
def database(path):
    with contextlib.closing(sqlite3.connect(path, timeout=10)) as connection:
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys=ON")
        with connection:
            yield connection


def initialize(path):
    with database(path) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript(SCHEMA)
        teacher_columns = {row["name"] for row in db.execute("PRAGMA table_info(teachers)")}
        for name, kind in (("username", "TEXT"), ("username_key", "TEXT"), ("password", "TEXT"),
                           ("must_change", "INTEGER NOT NULL DEFAULT 1"), ("failed", "INTEGER NOT NULL DEFAULT 0"),
                           ("locked_until", "INTEGER")):
            if name not in teacher_columns:
                db.execute(f"ALTER TABLE teachers ADD COLUMN {name} {kind}")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS teachers_username_key ON teachers(username_key)")
        if "credential" not in {row["name"] for row in db.execute("PRAGMA table_info(sessions)")}:
            db.execute("ALTER TABLE sessions ADD COLUMN credential TEXT")
        columns = {row["name"] for row in db.execute("PRAGMA table_info(students)")}
        if "username" in columns:
            return
        # Older databases kept one access key per student. Keep the progress and drop the keys.
        db.execute("PRAGMA foreign_keys=OFF")
        if columns:
            db.execute("ALTER TABLE students RENAME TO students_with_keys")
            db.execute(STUDENTS_TABLE)
            db.execute("INSERT INTO students(id, classroom, code, progress, revision, saved_at)"
                       " SELECT id, classroom, code, progress, revision, saved_at FROM students_with_keys")
            db.execute("DROP TABLE students_with_keys")
        else:
            db.execute(STUDENTS_TABLE)
        db.execute("PRAGMA foreign_keys=ON")


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def fields(data, names):
    if not isinstance(data, dict):
        raise ValueError("Invalid progress data.")
    return {name: data[name] for name in names.split() if name in data}


def section_map(data, value_check):
    if not isinstance(data, dict) or any(
        key not in "01234567" or len(key) != 1 or not value_check(int(key), value)
        for key, value in data.items()
    ):
        raise ValueError("Invalid chapter position.")
    return data


def clean_progress(raw):
    data = fields(raw, "sec pos unlock events hints facts sessions sessionDays state lastRoute lastSection finished tutorialPace")
    if data.get("tutorialPace") is None:
        data["tutorialPace"] = "guided"
    if not isinstance(data["tutorialPace"], str) or data["tutorialPace"] not in TUTORIAL_PLANS:
        raise ValueError("Invalid tutorial pace.")
    sec = data.get("sec")
    if not integer(sec, 0, 7):
        raise ValueError("Invalid chapter.")
    for key in ("pos", "unlock"):
        data[key] = section_map(data.get(key), lambda index, val: integer(val, 0, len(LESSONS[index]) - 1))
    if any(value > data["unlock"].get(key, 0) for key, value in data["pos"].items()):
        raise ValueError("Invalid chapter position.")
    data["finished"] = section_map(data.get("finished", {}), lambda _, val: type(val) is bool)
    sessions = data.get("sessions")
    if not integer(sessions, 0, 100_000):
        raise ValueError("Invalid sessions.")
    days = data.get("sessionDays")
    if not isinstance(days, list) or len(days) > 100_000 or any(not isinstance(day, str) or len(day) > 24 for day in days):
        raise ValueError("Invalid session dates.")
    for key in ("lastRoute", "lastSection"):
        if data.get(key) not in ROUTES | {""}:
            raise ValueError("Invalid lesson.")
    facts = data.get("facts")
    if not isinstance(facts, dict) or facts.keys() - ROUTES:
        raise ValueError("Invalid mastery record.")
    data["facts"] = {}
    for key, raw_fact in facts.items():
        fact = fields(raw_fact, "why l4 retell recall")
        if any(type(v) is not bool for v in fact.values()):
            raise ValueError("Invalid mastery record.")
        data["facts"][key] = fact
    events, hints = data.get("events"), data.get("hints")
    if not isinstance(events, list) or not isinstance(hints, list) or max(len(events), len(hints)) > 40_000:
        raise ValueError("Invalid learning history.")
    data["events"] = [clean_event(event, sessions) for event in events]
    data["hints"] = [clean_event(hint, sessions, hint_only=True) for hint in hints]
    state = data.get("state")
    if state is not None:
        state = fields(state, "key fail hint passed value valueTouched whyCards")
        expected = LESSONS[sec][data["pos"].get(str(sec), 0)]["key"]
        if state.get("key") != expected:
            state = None
        elif not (integer(state.get("fail"), 0, 100_000) and integer(state.get("hint"), 0, 3)
                  and type(state.get("passed")) is bool and integer(state.get("value"), 0, 1000)
                  and (state.get("whyCards") is None or integer(state["whyCards"], 0, 2))
                  and type(state.get("valueTouched", False)) is bool):
            raise ValueError("Invalid activity state.")
        else:
            # Resume the step without retaining typed answers or cached formula confirmations.
            state["passed"] = False
            state.pop("whyCards", None)
    data["state"] = state
    return data


def clean_event(raw, sessions, hint_only=False):
    names = "key sec week session level"
    if not hint_only:
        names += " step r kind ok first hint whyExplained tag day"
    event = fields(raw, names)
    sec, key, level, week = (event.get(k) for k in ("sec", "key", "level", "week"))
    if not (integer(sec, 0, 7) and isinstance(key, str) and integer(level, 0, 4)
            and isinstance(week, str) and re.fullmatch(r"\d{4}-W\d{2}", week)
            and integer(event.get("session"), 0, sessions)):
        raise ValueError("Invalid learning history.")
    ordinary = re.fullmatch(r"([0-7])\.(\d{1,3})", key)
    spiral = re.fullmatch(r"session\.\d{1,6}\.([a-z]+)\.(write|why|rebuild)\.\d{1,2}", key)
    if ordinary and int(ordinary[1]) == sec and int(ordinary[2]) < len(LESSONS[sec]):
        index = int(ordinary[2])
        step = LESSONS[sec][index]
        if not hint_only and (event.get("step"), event.get("r"), event.get("kind"), level) != (
                index, step["r"], step["kind"], step["level"]):
            raise ValueError("Invalid learning step.")
    elif not spiral or spiral[1] not in ROUTES or (not hint_only and (
            event.get("step") is not None or event.get("r") != spiral[1]
            or event.get("kind") != {"write":"spiral", "why":"spiralwhy", "rebuild":"rebuild"}[spiral[2]])):
        raise ValueError("Invalid learning step.")
    if not hint_only:
        if (any(type(event.get(k)) is not bool for k in ("ok", "first", "whyExplained"))
                or not integer(event.get("hint"), 0, 3)
                or event.get("tag") not in ("", None, "A", "B", "C", "D", "E", "F", "G")
                or not isinstance(event.get("day"), str) or len(event["day"]) > 24):
            raise ValueError("Invalid attempt.")
    return event


def summary(row):
    p = json.loads(row["progress"]) if row["progress"] else {}
    correct = {e["key"] for e in p.get("events", []) if e["ok"]}
    plan = TUTORIAL_PLANS.get(p.get("tutorialPace"), TUTORIAL_PLANS["guided"])
    section_rows = []
    for index, steps in enumerate(LESSONS):
        memories = [step for step in steps if step["kind"] == "memory"]
        quiz = [step for step in steps if step.get("quiz")]
        planned = [steps[step] for step in plan[index]] + quiz
        completed = sum(step["key"] in correct for step in planned)
        memory_count = sum(step["key"] in correct for step in memories)
        reasoning = {step["r"] for step in memories}
        has_reason = bool(reasoning) and all(p.get("facts", {}).get(r, {}).get("why") for r in reasoning)
        section_rows.append({
            "section": index, "completed": completed, "total": len(planned), "remembered": memory_count,
            "formulas": len(memories), "mastered": has_reason and memory_count == len(memories),
            "quizCompleted": sum(step["key"] in correct for step in quiz), "quizTotal": len(quiz),
        })
    sec = p.get("sec", 1)
    activity = sum(step <= p.get("pos", {}).get(str(sec), 0) for step in plan[sec])
    return {"code": row["code"], "savedAt": row["saved_at"], "section": sec,
            "activity": max(1, activity), "sections": section_rows}


class HttpError(Exception):
    def __init__(self, code, message):
        self.code = code
        self.message = message


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def send_content(self, status, content, mime, extra=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self' data:; "
                         "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                         "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(content)

    def json(self, value, status=200, extra=None):
        self.send_content(status, json.dumps(value, ensure_ascii=False).encode(), "application/json", extra)

    def body(self):
        if (self.headers.get("X-Workbook-Request") != "1"
                or self.headers.get("Sec-Fetch-Site") == "cross-site"
                or self.headers.get_content_type() != "application/json"):
            raise HttpError(403, "Send this request from the workbook.")
        size = int(self.headers.get("Content-Length", 0))
        if size < 1 or size > MAX_BODY:
            raise HttpError(413, "This progress record is too large.")
        data = json.loads(self.rfile.read(size))
        if not isinstance(data, dict):
            raise ValueError("Expected an object.")
        return data

    def session(self, db, role=None):
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        token = cookies.get("workbook_session")
        row = db.execute("SELECT * FROM sessions WHERE token=? AND expires>?",
                         (digest(token.value if token else ""), int(time.time()))).fetchone()
        if row and row["role"] == "teacher":
            teacher = db.execute("SELECT password,must_change FROM teachers WHERE id=?", (row["account"],)).fetchone()
            row = {**dict(row), "must_change":bool(teacher["must_change"])} if teacher and teacher["password"] and (
                digest(teacher["password"]) == row["credential"]) else None
        if row and row["role"] == "admin":
            admin = db.execute("SELECT credential FROM site_admin WHERE id=1").fetchone()
            if not admin or admin["credential"] != row["credential"]:
                row = None
        if role and (not row or row["role"] != role):
            raise HttpError(401 if not row else 403, "Sign in with the appropriate account.")
        return row

    def cookie(self, token="", age=SESSION_SECONDS):
        secure = "; Secure" if self.server.secure_cookie else ""
        return {"Set-Cookie": f"workbook_session={token}; Path=/; Max-Age={age}; HttpOnly; SameSite=Strict{secure}"}

    def staff_session(self, db, role=None):
        account = self.session(db, role)
        if not account or account["role"] not in ("admin", "teacher"):
            raise HttpError(403 if account else 401, "Sign in with the appropriate account.")
        if account["role"] == "teacher" and account["must_change"]:
            raise HttpError(403, "Set a new password before opening the classroom dashboard.")
        return account

    def login(self, db, data):
        role = data.get("role")
        credential = None
        if role == "admin":
            key = data.get("key")
            admin = db.execute("SELECT credential FROM site_admin WHERE id=1").fetchone()
            if not isinstance(key, str) or len(key) > 128 or not admin or not hmac.compare_digest(
                    digest(key.strip()), admin["credential"]):
                raise HttpError(401, "Check your admin access key.")
            account_id, must_change, credential = 1, False, admin["credential"]
        elif role in ("teacher", "student"):
            username, password = clean_username(data.get("username")), data.get("password")
            if not valid_username(username) or not isinstance(password, str) or not password or len(password) > 128:
                raise HttpError(401, WRONG_CREDENTIALS)
            table = "teachers" if role == "teacher" else "students"
            db.execute("BEGIN IMMEDIATE")
            account = db.execute(f"SELECT id, password, must_change, failed, locked_until FROM {table} WHERE username_key=?",
                                 (username_key(username),)).fetchone()
            if not account or not account["password"]:
                db.rollback()
                spend_time_on_unknown_user(password)
                raise HttpError(401, WRONG_CREDENTIALS)
            now = int(time.time())
            locked_until = account["locked_until"] or 0
            if locked_until > now:
                contact = "administrator" if role == "teacher" else "teacher"
                minutes = max(1, -(-(locked_until - now) // 60))
                raise HttpError(429, f"Too many sign-in attempts. Wait {minutes} minute{'' if minutes == 1 else 's'},"
                                      f" or ask your {contact} to reset your password.")
            if not verify_password(password, account["password"]):
                failed = account["failed"] + 1
                db.execute(f"UPDATE {table} SET failed=?, locked_until=? WHERE id=?",
                           (failed, now + lock_seconds(failed) if failed >= LOCK_AFTER else None, account["id"]))
                db.commit()
                raise HttpError(401, WRONG_CREDENTIALS)
            db.execute(f"UPDATE {table} SET failed=0, locked_until=NULL WHERE id=?", (account["id"],))
            account_id, must_change = account["id"], bool(account["must_change"])
            if role == "teacher":
                credential = digest(account["password"])
        else:
            raise HttpError(401, WRONG_CREDENTIALS)
        old = self.session(db)
        if old:
            db.execute("DELETE FROM sessions WHERE token=?", (old["token"],))
        now = int(time.time())
        db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions(token,role,account,expires,credential) VALUES (?,?,?,?,?)",
                   (digest(token), role, account_id, now+SESSION_SECONDS, credential))
        db.commit()
        self.json({"role":role, "mustChange":must_change}, extra=self.cookie(token))

    def student_overview(self, db, student_id):
        row = db.execute("SELECT s.*, c.label FROM students s JOIN classes c ON c.id=s.classroom WHERE s.id=?",
                         (student_id,)).fetchone()
        if not row:
            raise HttpError(401, "Student account unavailable.")
        record = summary(row)
        return {"code":row["code"], "username":row["username"], "mustChange":bool(row["must_change"]),
                "classLabel":row["label"], "savedAt":record["savedAt"], "section":record["section"],
                "activity":record["activity"], "sectionNames":SECTIONS, "sections":record["sections"]}

    def student_data(self, db, student_id):
        row = db.execute("""SELECT s.*, c.label FROM students s JOIN classes c ON c.id=s.classroom
                            WHERE s.id=?""", (student_id,)).fetchone()
        return {"id":row["id"], "code":row["code"], "classLabel":row["label"], "revision":row["revision"],
                "progress":json.loads(row["progress"]) if row["progress"] else None, "savedAt":row["saved_at"]}

    def class_record(self, db, teacher, class_id):
        record = db.execute("SELECT id,label FROM classes WHERE (teacher=? OR ? IS NULL) AND id=?",
                            (teacher,teacher,class_id)).fetchone()
        if not record:
            raise HttpError(404, "Class not found.")
        return record

    def teacher_accounts(self, db, route, method, data):
        self.staff_session(db, "admin")
        if route == "/api/teachers" and method == "GET":
            teachers = [{"owner":str(row["id"]), "username":row["username"], "mustChange":bool(row["must_change"])}
                        for row in db.execute("SELECT id,username,must_change FROM teachers WHERE username IS NOT NULL ORDER BY username_key")]
            legacy = [{"owner":row["name"]} for row in db.execute(
                """SELECT name FROM teachers WHERE username IS NULL AND name<>?
                   AND id IN (SELECT teacher FROM classes) ORDER BY name""", (ADMIN_OWNER,))]
            return self.json({"teachers":teachers, "legacy":legacy})
        if route == "/api/teachers" and method == "POST":
            username = clean_username(data.get("username"))
            if not valid_username(username):
                raise HttpError(400, "Each username needs 2 to 40 characters.")
            legacy = data.get("legacyOwner", "")
            if not isinstance(legacy, str):
                raise HttpError(400, "Choose an existing class owner.")
            password = temp_password(16)
            hashed = hash_password(password)
            db.execute("BEGIN IMMEDIATE")
            if db.execute("SELECT 1 FROM teachers WHERE username_key=?", (username_key(username),)).fetchone():
                raise HttpError(409, "This username is already assigned.")
            if legacy:
                row = db.execute("""SELECT id,username FROM teachers WHERE name=? AND name<>?
                                  AND id IN (SELECT teacher FROM classes)""", (legacy,ADMIN_OWNER)).fetchone()
                if not row:
                    raise HttpError(404, "Class owner not found.")
                if row["username"]:
                    raise HttpError(409, "This class owner is already assigned.")
                owner = row["id"]
                db.execute("UPDATE teachers SET username=?,username_key=?,password=? WHERE id=?",
                           (username,username_key(username),hashed,owner))
            else:
                owner = db.execute("INSERT INTO teachers(name,secret,username,username_key,password) VALUES (?,?,?,?,?)",
                                   ("staff:"+secrets.token_urlsafe(18),digest(secrets.token_urlsafe(24)),
                                    username,username_key(username),hashed)).lastrowid
            db.commit()
            return self.json({"owner":str(owner),"username":username,"password":password},201)
        if route == "/api/teachers/reset-password" and method == "POST":
            owner = data.get("owner")
            if not isinstance(owner, str) or not re.fullmatch(r"[0-9]{1,15}",owner):
                raise HttpError(404, "Teacher account not found.")
            password = temp_password(16)
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT username FROM teachers WHERE id=? AND username IS NOT NULL", (owner,)).fetchone()
            if not row:
                raise HttpError(404, "Teacher account not found.")
            db.execute("UPDATE teachers SET password=?,must_change=1,failed=0,locked_until=NULL WHERE id=?",
                       (hash_password(password),owner))
            db.execute("DELETE FROM sessions WHERE role='teacher' AND account=?", (owner,))
            db.commit()
            return self.json({"owner":owner,"username":row["username"],"password":password})
        raise HttpError(404, "Page not found.")

    def api(self, db, route):
        method = self.command
        data = self.body() if method in ("POST", "PUT") else {}
        if route == "/api/session" and method == "POST":
            return self.login(db, data)
        if route == "/api/session" and method == "GET":
            session = self.session(db)
            if not session:
                return self.json({"role":None, "mustChange":False})
            must_change = session["role"] == "teacher" and session["must_change"]
            if session["role"] == "student":
                row = db.execute("SELECT must_change FROM students WHERE id=?", (session["account"],)).fetchone()
                must_change = bool(row and row["must_change"])
            return self.json({"role":session["role"], "mustChange":must_change})
        if route == "/api/sign-out" and method == "POST":
            session = self.session(db)
            if session:
                db.execute("DELETE FROM sessions WHERE token=?", (session["token"],))
            db.commit()
            return self.json({"ok":True}, extra=self.cookie(age=0))
        if route == "/api/password" and method == "POST":
            db.execute("BEGIN IMMEDIATE")
            account = self.session(db)
            if not account or account["role"] not in ("teacher","student"):
                raise HttpError(403 if account else 401, "Sign in with the appropriate account.")
            table = "teachers" if account["role"] == "teacher" else "students"
            user = db.execute(f"SELECT username, password FROM {table} WHERE id=?", (account["account"],)).fetchone()
            current, new = data.get("currentPassword"), data.get("newPassword")
            if not user or not user["password"] or not isinstance(current, str) or len(current)>128 \
                    or not verify_password(current, user["password"]):
                raise HttpError(401, "Check your current password.")
            check_new_password(new, user["username"])
            if verify_password(new, user["password"]):
                raise HttpError(400, "Choose a password you have not used before.")
            hashed = hash_password(new)
            db.execute(f"UPDATE {table} SET password=?,must_change=0,failed=0,locked_until=NULL WHERE id=?",
                       (hashed,account["account"]))
            db.execute("DELETE FROM sessions WHERE role=? AND account=? AND token<>?",
                       (account["role"],account["account"],account["token"]))
            if account["role"] == "teacher":
                db.execute("UPDATE sessions SET credential=? WHERE token=?", (digest(hashed), account["token"]))
            db.commit()
            return self.json({"ok":True, "mustChange":False})
        if route == "/api/me" and method == "GET":
            return self.json(self.student_overview(db, self.session(db, "student")["account"]))
        if route == "/api/progress":
            account = self.session(db, "student")["account"]
            if method == "GET":
                return self.json(self.student_data(db, account))
            if method == "PUT":
                stored = db.execute("SELECT must_change FROM students WHERE id=?", (account,)).fetchone()
                if stored and stored["must_change"]:
                    raise HttpError(403, "Create a new password before saving progress.")
                if type(data.get("studentId")) is not int or data["studentId"] != account:
                    raise HttpError(403, "The signed-in student changed. Sign in again to sync.")
                revision = data.get("revision")
                if not integer(revision, 0, 100_000_000):
                    raise ValueError("Invalid save version.")
                if data.get("importBackup") is True:
                    stored = self.student_data(db, account)
                    if stored["progress"] and stored["progress"]["events"]:
                        raise HttpError(400, "Import a backup into an account without recorded attempts.")
                progress = clean_progress(data.get("progress"))
                draft = json.dumps(progress, ensure_ascii=False, separators=(",", ":"))
                saved_at = int(time.time())
                changed = db.execute("""UPDATE students SET progress=?, revision=revision+1, saved_at=?
                                        WHERE id=? AND revision=?""", (draft, saved_at, account, revision))
                if changed.rowcount != 1:
                    return self.json({"error":"Another device saved progress.", "remote":self.student_data(db, account)}, 409)
                db.commit()
                return self.json({"revision":revision+1, "savedAt":saved_at})
        if route in ("/api/teachers","/api/teachers/reset-password"):
            return self.teacher_accounts(db,route,method,data)
        if route == "/api/classes":
            staff = self.staff_session(db)
            admin = staff["role"] == "admin"
            if method == "GET":
                if admin:
                    rows = db.execute("""SELECT c.id,c.label,
                        COALESCE(t.username,CASE WHEN t.name=? THEN 'Administrator' ELSE t.name END) AS owner
                        FROM classes c JOIN teachers t ON t.id=c.teacher ORDER BY c.id""", (ADMIN_OWNER,))
                else:
                    rows = db.execute("SELECT id,label FROM classes WHERE teacher=? ORDER BY id", (staff["account"],))
                return self.json({"sections":SECTIONS, "classes":[dict(row) for row in rows]})
            if method == "POST":
                label = data.get("label")
                if not isinstance(label, str) or not 1 <= len(label.strip()) <= 60:
                    raise HttpError(400, "Enter a class label up to 60 characters.")
                owner = staff["account"]
                if admin:
                    target = data.get("owner","")
                    if target == "":
                        db.execute("INSERT OR IGNORE INTO teachers(name,secret) VALUES (?,?)",
                                   (ADMIN_OWNER,digest(secrets.token_urlsafe(24))))
                        owner = db.execute("SELECT id FROM teachers WHERE name=?", (ADMIN_OWNER,)).fetchone()["id"]
                    else:
                        found = db.execute("SELECT id FROM teachers WHERE id=? AND username IS NOT NULL", (target,)).fetchone() \
                            if isinstance(target,str) and re.fullmatch(r"[0-9]{1,15}",target) else None
                        if not found:
                            raise HttpError(404, "Teacher account not found.")
                        owner = found["id"]
                created = db.execute("INSERT INTO classes(teacher,label) VALUES (?,?)", (owner,label.strip()))
                db.commit()
                return self.json({"id":created.lastrowid}, 201)
        match = re.fullmatch(r"/api/classes/(\d{1,12})(/students)?", route)
        if match:
            staff = self.staff_session(db)
            account = None if staff["role"] == "admin" else staff["account"]
            class_id = int(match[1])
            record = self.class_record(db, account, class_id)
            if method == "GET" and not match[2]:
                rows = db.execute("SELECT * FROM students WHERE classroom=? ORDER BY id", (class_id,)).fetchall()
                return self.json({"class":dict(record), "students":[
                    {**summary(row), "username":row["username"], "mustChange":bool(row["must_change"])} for row in rows]})
            if method == "POST" and match[2]:
                usernames = data.get("usernames")
                if not isinstance(usernames, list) or not 1 <= len(usernames) <= 50:
                    raise HttpError(400, "Add 1 to 50 usernames at a time.")
                names = [clean_username(name) for name in usernames]
                keys = [username_key(name) for name in names]
                if any(not valid_username(name) for name in names):
                    raise HttpError(400, "Each username needs 2 to 40 characters.")
                if len(set(keys)) != len(keys):
                    raise HttpError(400, "Each username in the list must be different.")
                db.execute("BEGIN IMMEDIATE")
                start = db.execute("SELECT COUNT(*) FROM students WHERE classroom=?", (class_id,)).fetchone()[0]
                if start + len(names) > 200:
                    raise HttpError(400, "This class can have up to 200 students.")
                clash = db.execute("SELECT username_key FROM students WHERE username_key IN ({})".format(",".join("?" * len(keys))),
                                   keys).fetchone()
                if clash:
                    name = names[keys.index(clash["username_key"])]
                    raise HttpError(409, f'The username "{name}" is already taken. Add a class or number, for example "{name} 3B".')
                students = []
                for index, name in enumerate(names):
                    code = f"S{start+index+1:02}"
                    password = temp_password()
                    db.execute("INSERT INTO students(classroom,code,username,username_key,password,must_change)"
                               " VALUES (?,?,?,?,?,1)", (class_id, code, name, keys[index], hash_password(password)))
                    students.append({"code":code, "username":name, "password":password})
                db.commit()
                return self.json({"students":students}, 201)
        account_match = re.fullmatch(r"/api/classes/(\d{1,12})/students/([A-Za-z0-9]{1,12})/account", route)
        if account_match and method == "POST":
            staff = self.staff_session(db)
            account = None if staff["role"] == "admin" else staff["account"]
            class_id, code = int(account_match[1]), account_match[2]
            self.class_record(db, account, class_id)
            renaming = data.get("username") is not None
            name = clean_username(data.get("username")) if renaming else None
            if renaming and not valid_username(name):
                raise HttpError(400, "Each username needs 2 to 40 characters.")
            student = db.execute("SELECT id, code, username, password FROM students WHERE classroom=? AND code=?",
                                 (class_id, code)).fetchone()
            if not student:
                raise HttpError(404, "Student not found.")
            next_name = name if renaming else student["username"]
            if not next_name:
                raise HttpError(400, "Enter a username for this student.")
            if renaming and username_key(name) != username_key(student["username"] or ""):
                clash = db.execute("SELECT 1 FROM students WHERE username_key=? AND id<>?",
                                   (username_key(name), student["id"])).fetchone()
                if clash:
                    raise HttpError(409, f'The username "{name}" is already taken. Add a class or number, for example "{name} 3B".')
                db.execute("UPDATE students SET username=?, username_key=? WHERE id=?",
                           (name, username_key(name), student["id"]))
            password = None
            if data.get("reset") is True or not student["password"]:
                password = temp_password()
                db.execute("UPDATE students SET password=?, must_change=1, failed=0, locked_until=NULL WHERE id=?",
                           (hash_password(password), student["id"]))
                db.execute("DELETE FROM sessions WHERE role='student' AND account=?", (student["id"],))
            db.commit()
            return self.json({"code":student["code"], "username":next_name, "password":password})
        raise HttpError(404, "Page not found.")

    def respond(self):
        route = urlsplit(self.path).path
        assets = {
            "/":("mensuration-iii.html","text/html; charset=utf-8"),
            "/admin":("teacher.html","text/html; charset=utf-8"),
            "/teacher":("teacher.html","text/html; charset=utf-8"),
            "/teacher.js":("teacher.js","text/javascript; charset=utf-8"),
            "/teacher.css":("teacher.css","text/css; charset=utf-8"),
            "/login":("mensuration-iii.html","text/html; charset=utf-8"),
            "/login.html":("mensuration-iii.html","text/html; charset=utf-8"),
            "/login.js":("login.js","text/javascript; charset=utf-8"),
            "/login.css":("login.css","text/css; charset=utf-8"),
            "/mensuration-iii.html":("mensuration-iii.html","text/html; charset=utf-8"),
            "/download/backend":("mensuration-backend.zip","application/zip"),
        }
        try:
            if route.startswith("/api/") and self.command != "HEAD":
                with database(self.server.db_path) as db:
                    return self.api(db, route)
            if route not in assets or self.command not in ("GET", "HEAD"):
                raise HttpError(404, "Page not found.")
            name, mime = assets[route]
            file = ROOT / name
            extra = {}
            if route == "/mensuration-iii.html" or route == "/download/backend":
                extra["Content-Disposition"] = f'attachment; filename="{name}"'
            content = file.read_bytes()
            if route in ("/", "/login", "/login.html"):
                content = content.replace(b'<html lang="en">', b'<html lang="en" data-connected>', 1)
            return self.send_content(200, content, mime, extra)
        except HttpError as error:
            return self.json({"error":error.message}, error.code)
        except (ValueError, TypeError, KeyError, UnicodeError):
            return self.json({"error":"The request contains invalid data."}, 400)
        except FileNotFoundError:
            return self.json({"error":"File not found."}, 404)

    do_GET = do_HEAD = do_POST = do_PUT = respond


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=ROOT / "data" / "workbook.sqlite3")
    commands = parser.add_subparsers(dest="command", required=True)
    serve = commands.add_parser("serve")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", default=3000, type=int)
    serve.add_argument("--insecure-http", action="store_true", help="Allow cookies over plain HTTP on a trusted test LAN.")
    commands.add_parser("add-admin", help="Set up the first administrator access key.")
    args = parser.parse_args()
    args.db.parent.mkdir(parents=True, exist_ok=True)
    initialize(args.db)
    if args.command == "add-admin":
        key = secrets.token_urlsafe(24)
        with database(args.db) as db:
            try:
                db.execute("INSERT INTO site_admin VALUES (1,?)", (digest(key),))
            except sqlite3.IntegrityError:
                parser.exit(1, "An administrator key is already set.\n")
        print(key)
        return
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.db_path = args.db
        server.secure_cookie = not args.insecure_http
        print(f"Workbook listening on {args.host}:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
