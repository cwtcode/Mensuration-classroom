# Mensuration (III) classroom workbook

A GitHub-ready project with the connected student workbook, teacher dashboard, and downloadable offline HTML. Student progress is stored in PostgreSQL. The site and API run on Netlify.

## Deploy from GitHub to Netlify

1. Extract the ZIP. Open the `mensuration-classroom` folder and push **its contents** to a GitHub repository. Keep `netlify.toml` at the repository root.
2. In Netlify, choose **Add new project → Import an existing project** and select the repository. The included `netlify.toml` configures the build and Functions.
3. In your project, open **Data & storage → Database** and create a Netlify Database. Netlify supplies the connection for the workbook and applies the schema migration when the production deploy is published. For an external PostgreSQL server, set `DATABASE_URL` to its pooled connection string including the provider’s TLS setting. The external database role needs permission to create tables and read and write the workbook’s data.
4. In the project’s environment variables, add the teacher key below. Give it **Functions** scope if your Netlify plan exposes scope selection. Apply it to the intended deploy context and deploy again if the project has already built.

   | Variable | Value |
   | --- | --- |
   | `TEACHER_ACCESS_KEY` | A private key generated with the command below |

   Generate the key locally and paste the output into Netlify. Store it in your password manager.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
   ```

5. Open **`/teacher`** on your Netlify site and enter the teacher key. Create a class, generate student keys, and download the key list. Share the site’s homepage with students and give each student only their own key. They use it on every device.

The homepage shows saved tutorial and quiz progress for each section. Students can start either activity from the dashboard. Every five different quiz questions attempted earns a badge. Students can download earned cards and badges as PNG images, or share them through the device share menu where available. The teacher dashboard shows quiz completion separately from tutorials and formula mastery.

For external PostgreSQL, the first API request creates the workbook tables. Classroom data stays in PostgreSQL across rebuilds. Use a separate database for a deploy preview if you want to test it with its own records. Preview accounts and SQLite databases from earlier versions do not travel with this source ZIP. Use the workbook’s progress backup import for existing student progress.

### Optional additional teachers

Set `WORKBOOK_TEACHERS` to a JSON object with one entry per teacher, using distinct generated keys. Account labels may contain letters, digits, hyphens, and underscores. A label identifies the owner of a roster, so keep the same label when rotating its key. `TEACHER_ACCESS_KEY` uses the label `teacher`.

```json
{"teacher_lee":"replace_with_a_generated_key","teacher_chan":"replace_with_a_different_generated_key"}
```

## Files and development

| Path | Purpose |
| --- | --- |
| `src/` | Editable learning activities, workbook logic, reward illustrations, and styles |
| `public/` | Netlify site output, teacher dashboard, and standalone workbook |
| `netlify/functions/` and `server/` | Classroom API, PostgreSQL schema, and progress validation |
| `local/` | Optional Python and SQLite edition with separate instructions |

Use Node.js 22 or later.

```sh
npm ci
npm test
npm run build
```

The tests exercise the API with an embedded PostgreSQL engine. To try the hosted paths locally with a real PostgreSQL database, supply `DATABASE_URL` and the teacher settings from Step 4 and run `npx netlify-cli dev`. Use a separate database from the live classroom.

On the deployed site, `/mensuration-iii.html` downloads the self-contained offline workbook. Students can export their offline progress from **Workbook settings → Download progress backup**, then import it into a new connected account using the class connection panel.
