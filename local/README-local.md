# Mensuration (III) classroom workbook

The server gives each student a username and a one-time temporary password, and saves their progress in SQLite. Each teacher can create classes and monitor the students in those classes. The HTML workbook is also available as a standalone download.

## Run locally

Extract the ZIP and open a terminal in the `mensuration-backend` folder. Python 3.10 or later is required. There are no third-party dependencies.

```sh
python3 server.py add-teacher teacher-1
python3 server.py serve
```

The first command prints a teacher access key. Keep it private. Run the command with a different account label for each teacher who needs a separate roster. Sign in at http://localhost:3000/teacher. Create a class, then type the usernames to issue. The dashboard shows each username with a one-time temporary password; download the list and give each student only their own account. A student signs in with their username and temporary password on every device, and must choose their own password the first time. Students can also sign in at http://localhost:3000/login to see their own progress by section.

## Make it available to students

Host the folder on a school-approved machine under a stable HTTPS address. Keep the default secure cookies and forward HTTPS requests to the Python service on localhost. The default address is only reachable on the machine running the server. For a trusted LAN trial over plain HTTP, run `python3 server.py serve --host 0.0.0.0 --insecure-http`. Passwords travel over that network in plain HTTP.

The default database is `data/workbook.sqlite3`. Store it on a persistent volume and back it up using SQLite’s backup command or API. Pass `--db /path/to/workbook.sqlite3` before either subcommand to use a central database path. The downloadable release contains workbook and server files.

## Save and monitor progress

- The connected workbook automatically saves activity records, the current chapter and step, and mastery flags. Cards and badges follow the same progress record. Draft answers and explanations stay in the student’s browser.
- If the network drops while the workbook is open, the browser keeps pending changes and attempts to sync when the connection returns. If two devices update the same record, the student sees both save options and can download a backup before choosing which copy to continue with.
- To bring over offline work, choose **Workbook settings → Download progress backup** in the updated offline workbook. Sign into an empty connected account and choose **Import progress backup** from the class connection panel.
- The teacher dashboard refreshes while it is open. It displays anonymous student codes, usernames, password status, last save time, activity completion, formulas recalled, and mastery by section. The dashboard reads progress reported by the workbook and can reset a forgotten password to a new temporary password.
- The standalone workbook opens directly in a browser and saves locally. It can be downloaded at `/mensuration-iii.html`.
