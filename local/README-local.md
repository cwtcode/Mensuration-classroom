# Mensuration (III) classroom workbook

The server gives each student a username and a one-time temporary password, and saves their progress in SQLite. Each teacher can create classes and monitor the students in those classes. The HTML workbook is also available as a standalone download.

## Run locally

Extract the ZIP and open a terminal in the `mensuration-backend` folder. Python 3.10 or later is required. There are no third-party dependencies.

```sh
python3 server.py add-admin
python3 server.py serve
```

The first command prints the administrator access key. Sign in at http://localhost:3000/admin to create teacher accounts, assign new classes to teachers, and issue student accounts in any class. Use **Existing classes** when creating an account for a teacher whose classes are already in this SQLite database. Their students and progress stay with the class.

Teachers use their username and temporary password at http://localhost:3000/teacher. They choose a new password at first sign-in. Teachers can create classes, add students, and monitor progress in their own classes. Give each student only their own username and temporary password. Students sign in on the homepage or at http://localhost:3000/login and choose a new password on their first visit.

## Make it available to students

Host the folder on a school-approved machine under a stable HTTPS address. Keep the default secure cookies and forward HTTPS requests to the Python service on localhost. The default address is only reachable on the machine running the server. For a trusted LAN trial over plain HTTP, run `python3 server.py serve --host 0.0.0.0 --insecure-http`. Passwords travel over that network in plain HTTP.

The default database is `data/workbook.sqlite3`. Store it on a persistent volume and back it up using SQLite’s backup command or API. Pass `--db /path/to/workbook.sqlite3` before a subcommand to use a central database path. The downloadable release contains workbook and server files.

## Save and monitor progress

- The connected workbook automatically saves activity records, the current chapter and step, and mastery flags. Cards and badges follow the same progress record. Draft answers and explanations stay in the student’s browser.
- If the network drops while the workbook is open, the browser keeps pending changes and attempts to sync when the connection returns. If two devices update the same record, the student sees both save options and can download a backup before choosing which copy to continue with.
- To bring over offline work, choose **Workbook settings → Download progress backup** in the updated offline workbook. Sign into an empty connected account and choose **Import progress backup** from the class connection panel.
- The teacher dashboard refreshes while it is open. It displays anonymous student codes, usernames, password status, last save time, activity completion, formulas recalled, and mastery by section. The dashboard reads progress reported by the workbook and can reset a forgotten password to a new temporary password.
- The standalone workbook opens directly in a browser and saves locally. It can be downloaded at `/mensuration-iii.html`.
