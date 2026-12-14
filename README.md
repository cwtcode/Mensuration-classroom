# Mensuration (III) classroom workbook

A GitHub-ready project with the connected student workbook, teacher dashboard, and downloadable offline HTML. Student progress is stored in PostgreSQL. The site and API run on Netlify.

## Deploy from GitHub to Netlify

1. Extract the ZIP. Open the `mensuration-classroom` folder and push **its contents** to a GitHub repository. Keep `netlify.toml` at the repository root.
2. Create an empty PostgreSQL database with your preferred provider, such as Neon or Supabase. Copy its **pooled PostgreSQL connection string**, including the provider’s TLS setting. The database role needs permission to create tables and read and write the workbook’s data in its default schema.
3. In Netlify, choose **Add new project → Import an existing project** and select the repository. The included `netlify.toml` sets the build command to `npm run build`, the publish directory to `public`, and the Functions directory to `netlify/functions`.
4. In the project’s environment variables, add the two values below. Give them **Functions** scope if your Netlify plan exposes scope selection. Apply them to the intended deploy context and deploy again if the project has already built.

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | The pooled connection string from your PostgreSQL provider |
   | `TEACHER_ACCESS_KEY` | A private key generated with the command below |

   Generate the key locally and paste the output into Netlify. Store it in your password manager.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
   ```

5. Open **`/teacher`** on your Netlify site and enter the teacher key. Create a class, generate student keys, and download the key list. Share the site’s homepage with students and give each student only their own key. They use it on every device.

Each section from pre-learning through Frustums ends with a four-question quiz. Students can retry questions with hints and revisit the quiz from the Chapter map. The teacher dashboard shows quiz completion separately from formula mastery.

The first API request creates the workbook tables. Classroom data stays in the external database across rebuilds. Use a separate database for a deploy preview if you want to test it with its own records. Preview accounts and SQLite databases from earlier versions do not travel with this source ZIP. Use the workbook’s progress backup import for existing student progress.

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

The tests exercise the API with an embedded PostgreSQL engine. To try the hosted paths locally with a real PostgreSQL database, supply the environment variables from Step 4 and run `npx netlify-cli dev`. Use a separate database from the live classroom.

On the deployed site, `/mensuration-iii.html` downloads the self-contained offline workbook. Students can export their offline progress from **Workbook settings → Download progress backup**, then import it into a new connected account using the class connection panel.
