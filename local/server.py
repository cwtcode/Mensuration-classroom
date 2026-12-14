"""Same-origin workbook and progress service. Requires Python 3.10+."""
import argparse
import contextlib
import hashlib
import json
import re
import secrets
import sqlite3
import time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
SECTIONS = CATALOG["sections"]
LESSONS = CATALOG["lessons"]
ROUTES = {step["r"] for section in LESSONS for step in section} - {""}
MAX_BODY = 8 * 1024 * 1024
SESSION_SECONDS = 14 * 86400
SCHEMA = """
CREATE TABLE IF NOT EXISTS teachers(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, secret TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY, teacher INTEGER NOT NULL REFERENCES teachers(id), label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, classroom INTEGER NOT NULL REFERENCES classes(id),
    code TEXT NOT NULL, secret TEXT UNIQUE NOT NULL, progress TEXT, revision INTEGER NOT NULL DEFAULT 0, saved_at INTEGER,
    UNIQUE(classroom, code));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT NOT NULL, account INTEGER NOT NULL, expires INTEGER NOT NULL);
"""


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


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
    data = fields(raw, "sec pos unlock events hints facts sessions sessionDays state lastRoute lastSection finished")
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
    section_rows = []
    for index, steps in enumerate(LESSONS):
        completed = sum(step["key"] in correct for step in steps)
        memories = [step for step in steps if step["kind"] == "memory"]
        quiz = [step for step in steps if step.get("quiz")]
        memory_count = sum(step["key"] in correct for step in memories)
        reasoning = {step["r"] for step in memories}
        has_reason = bool(reasoning) and all(p.get("facts", {}).get(r, {}).get("why") for r in reasoning)
        section_rows.append({
            "section": index, "completed": completed, "total": len(steps), "remembered": memory_count,
            "formulas": len(memories), "mastered": has_reason and memory_count == len(memories),
            "quizCompleted": sum(step["key"] in correct for step in quiz), "quizTotal": len(quiz),
        })
    sec = p.get("sec", 1)
    return {"code": row["code"], "savedAt": row["saved_at"], "section": sec,
            "activity": p.get("pos", {}).get(str(sec), 0) + 1, "sections": section_rows}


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
        if role and (not row or row["role"] != role):
            raise HttpError(401 if not row else 403, "Sign in with the appropriate account.")
        return row

    def cookie(self, token="", age=SESSION_SECONDS):
        secure = "; Secure" if self.server.secure_cookie else ""
        return {"Set-Cookie": f"workbook_session={token}; Path=/; Max-Age={age}; HttpOnly; SameSite=Strict{secure}"}

    def login(self, db, data):
        role, key = data.get("role"), data.get("key")
        if role not in ("student", "teacher") or not isinstance(key, str) or len(key) > 128:
            raise HttpError(401, "Check your access key.")
        table = {"teacher":"teachers", "student":"students"}[role]
        account = db.execute(f"SELECT id FROM {table} WHERE secret=?", (digest(key.strip()),)).fetchone()
        if not account:
            raise HttpError(401, "Check your access key.")
        old = self.session(db)
        if old:
            db.execute("DELETE FROM sessions WHERE token=?", (old["token"],))
        now = int(time.time())
        db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES (?, ?, ?, ?)", (digest(token), role, account["id"], now+SESSION_SECONDS))
        db.commit()
        self.json({"role":role}, extra=self.cookie(token))

    def student_data(self, db, student_id):
        row = db.execute("""SELECT s.*, c.label FROM students s JOIN classes c ON c.id=s.classroom
                            WHERE s.id=?""", (student_id,)).fetchone()
        return {"id":row["id"], "code":row["code"], "classLabel":row["label"], "revision":row["revision"],
                "progress":json.loads(row["progress"]) if row["progress"] else None, "savedAt":row["saved_at"]}

    def class_record(self, db, teacher, class_id):
        record = db.execute("SELECT id, label FROM classes WHERE teacher=? AND id=?", (teacher, class_id)).fetchone()
        if not record:
            raise HttpError(404, "Class not found.")
        return record

    def api(self, db, route):
        method = self.command
        data = self.body() if method in ("POST", "PUT") else {}
        if route == "/api/session" and method == "POST":
            return self.login(db, data)
        if route == "/api/session" and method == "GET":
            session = self.session(db)
            return self.json({"role": session["role"] if session else None})
        if route == "/api/sign-out" and method == "POST":
            session = self.session(db)
            if session:
                db.execute("DELETE FROM sessions WHERE token=?", (session["token"],))
            db.commit()
            return self.json({"ok":True}, extra=self.cookie(age=0))
        if route == "/api/progress":
            account = self.session(db, "student")["account"]
            if method == "GET":
                return self.json(self.student_data(db, account))
            if method == "PUT":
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
        if route == "/api/classes":
            account = self.session(db, "teacher")["account"]
            if method == "GET":
                return self.json({"sections":SECTIONS, "classes":[dict(row) for row in db.execute(
                    "SELECT id, label FROM classes WHERE teacher=? ORDER BY id", (account,))]})
            if method == "POST":
                label = data.get("label")
                if not isinstance(label, str) or not 1 <= len(label.strip()) <= 60:
                    raise ValueError("Enter a class label up to 60 characters.")
                created = db.execute("INSERT INTO classes(teacher,label) VALUES (?,?)", (account, label.strip()))
                db.commit()
                return self.json({"id":created.lastrowid}, 201)
        match = re.fullmatch(r"/api/classes/(\d{1,12})(/students)?", route)
        if match:
            account = self.session(db, "teacher")["account"]
            class_id = int(match[1])
            record = self.class_record(db, account, class_id)
            if method == "GET" and not match[2]:
                rows = db.execute("SELECT * FROM students WHERE classroom=? ORDER BY id", (class_id,))
                return self.json({"class":dict(record), "students":[summary(row) for row in rows]})
            if method == "POST" and match[2]:
                count = data.get("count")
                if not integer(count, 1, 50):
                    raise ValueError("Create 1 to 50 student keys at a time.")
                db.execute("BEGIN IMMEDIATE")
                start = db.execute("SELECT COUNT(*) FROM students WHERE classroom=?", (class_id,)).fetchone()[0]
                if start+count > 200:
                    raise ValueError("This class already has the maximum of 200 student codes.")
                students = []
                for number in range(start+1, start+count+1):
                    code = f"S{number:02}"
                    key = secrets.token_urlsafe(18)
                    db.execute("INSERT INTO students(classroom,code,secret) VALUES (?,?,?)", (class_id,code,digest(key)))
                    students.append({"code":code, "key":key})
                db.commit()
                return self.json({"students":students}, 201)
        raise HttpError(404, "Page not found.")

    def respond(self):
        route = urlsplit(self.path).path
        assets = {
            "/":("mensuration-iii.html","text/html; charset=utf-8"),
            "/teacher":("teacher.html","text/html; charset=utf-8"),
            "/teacher.js":("teacher.js","text/javascript; charset=utf-8"),
            "/teacher.css":("teacher.css","text/css; charset=utf-8"),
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
            if route == "/":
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
    teacher = commands.add_parser("add-teacher")
    teacher.add_argument("name", help="A private account label")
    args = parser.parse_args()
    args.db.parent.mkdir(parents=True, exist_ok=True)
    initialize(args.db)
    if args.command == "add-teacher":
        key = secrets.token_urlsafe(24)
        with database(args.db) as db:
            db.execute("INSERT INTO teachers(name,secret) VALUES (?,?)", (args.name,digest(key)))
        print(key)
        return
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.db_path = args.db
        server.secure_cookie = not args.insecure_http
        print(f"Workbook listening on {args.host}:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
