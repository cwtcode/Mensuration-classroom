# Mensuration (III) classroom workbook

A GitHub-ready project with the connected student workbook, teacher dashboard, and downloadable offline HTML. Student progress is stored in PostgreSQL. The site and API run on Netlify.

The chapter map follows Book 3B, Chapter 7, **Areas and Volumes (III)** in *Junior Secondary Mathematics in Action*. The workbook uses its own interactive illustrations and practice questions.

## Deploy from GitHub to Netlify

1. Extract the ZIP. Open the `mensuration-classroom` folder and push **its contents** to a GitHub repository. Keep `netlify.toml` at the repository root.
2. In Netlify, choose **Add new project → Import an existing project** and select the repository. The included `netlify.toml` configures the build and Functions.
3. In your project, open **Data & storage → Database** and create a Netlify Database. Netlify supplies the connection for the workbook and applies the schema migration when the production deploy is published. For an external PostgreSQL server, set `DATABASE_URL` to its pooled connection string including the provider’s TLS setting. The external database role needs permission to create tables and read and write the workbook’s data.
4. In the project’s environment variables, add the administrator key below. Give it **Functions** scope if your Netlify plan exposes scope selection. Apply it to the intended deploy context and deploy again if the project has already built.

   | Variable | Value |
   | --- | --- |
   | `ADMIN_ACCESS_KEY` | A private key generated with the command below |

   Generate the key locally and paste the output into Netlify. Store it in your password manager.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
   ```

5. Open **`/admin`** and sign in with the administrator key. Create teacher usernames and share each temporary password privately. If a teacher already had a class under an earlier installation, select the previous class owner when creating their account. The existing roster and progress stay with that class.
6. Teachers sign in at **`/teacher`** with their username and temporary password. They choose a new password at first sign-in, then create classes, issue student accounts, and monitor their classes. Administrators can add students to any class and can assign a new class to a teacher.

When issuing student accounts, enter one username per line. Save the temporary passwords shown in the dashboard and give each student only their own credentials. Students choose a new password at first sign-in.

Students sign in on the homepage or at **`/login`**. Their dashboard shows chapter-wide progress bars for tutorial activities and quiz questions, plus the number of earned cards and badges. Students choose **Tutorials** or **Quizzes** to see the available topics. **My progress** shows detailed activity and mastery records.

Passwords are never stored in plain text and are never shown again after they are issued. A student who forgets their password asks the teacher, who can reset it from the dashboard to a new temporary password; the old password and any open sessions stop working. Repeated wrong passwords pause sign-in for that account for a few minutes.

On the Tutorials page, **Quick review** uses a demonstration, explanation and recall activity for each skill. **Step by step** adds a small amount of practice. Students can open **Extra practice** to use all Formula Builder levels. Their chosen pace is saved to their account and determines the tutorial progress total in both dashboards. Every five different quiz questions attempted earns a badge. A pop-up appears when a student earns a quiz or Formula Builder badge. Students can download earned cards and badges as PNG images, or share them through the device share menu where available. The teacher dashboard shows quiz completion separately from tutorials and formula mastery.

The **3D solid sandbox** on the student dashboard lets students create and rotate eight types of solid, choose their own dimensions, check volume and total surface area calculations, and reveal worked solutions. For a frustum, the solution uses similar triangles to find the cone heights, then compares the whole cone with the removed tip. The sandbox also works in the offline workbook. Its figures stay in the current tab.

For external PostgreSQL, the first API request creates the workbook tables. Classroom data stays in PostgreSQL across rebuilds. Use a separate database for a deploy preview if you want to test it with its own records. Preview accounts and SQLite databases from earlier versions do not travel with this source ZIP. Use the workbook’s progress backup import for existing student progress.

### Existing classroom installations

If `ADMIN_ACCESS_KEY` is unset, the existing `TEACHER_ACCESS_KEY` becomes the administrator key. Set `ADMIN_ACCESS_KEY` to a new private value if the previous key was shared. Older `WORKBOOK_TEACHERS` keys no longer grant access. Use the **Existing classes** selector on the administrator dashboard to attach those class records to the new teacher usernames. Administrators can also reset teacher passwords, which ends the teacher’s existing sessions.

## Files and development

| Path | Purpose |
| --- | --- |
| `src/` | Editable learning activities, workbook logic, reward illustrations, and styles |
| `public/` | Netlify site output, student sign-in page, teacher dashboard, and standalone workbook |
| `netlify/functions/` and `server/` | Classroom API, PostgreSQL schema, and progress validation |
| `local/` | Optional Python and SQLite edition with separate instructions |

Use Node.js 22 or later.

```sh
npm ci
npm test
npm run build
```

The tests exercise the API with an embedded PostgreSQL engine. To try the hosted paths locally with a real PostgreSQL database, supply `DATABASE_URL` and the administrator settings from Step 4 and run `npx netlify-cli dev`. Use a separate database from the live classroom.

On the deployed site, `/mensuration-iii.html` downloads the self-contained offline workbook. Students can export their offline progress from **Workbook settings → Download progress backup**, then import it into a new connected account using the class connection panel.
