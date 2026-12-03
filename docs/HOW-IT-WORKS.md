# How What's Left works

What's Left turns an assignment brief (a "case") into a checklist, and then checks your
own work against that checklist. This document walks through what happens at each step
and where the code for it lives.

## The idea in one picture

```
 Browser                          Server (Next.js route handlers)            Outside
 ───────                          ───────────────────────────────            ───────
 drop case.pdf ──upload──────────────────────────────────────────────────▶  File storage
        │
        └─ POST /extract ───────▶ read file ◀────────────────────────────── File storage
                                  ask the model for requirements ─────────▶ Gemini / Claude
 rows appear one by one ◀─stream─ + deadlines, as structured data
                                  save to Postgres

 drop my-work.pdf ─ same upload, then POST /compare
                                  load saved requirements from Postgres
                                  ask the model for a verdict per item ───▶ Gemini / Claude
 statuses fill in ◀───────stream─ save verdicts to Postgres
```

There are two model calls in the whole app: **extract** and **compare**. Everything else
is ordinary web application code around them.

## Step 1: a file is dropped

*Code: `src/components/drop-zone.tsx`, `src/store/app-store.ts`, `src/app/api/upload/route.ts`, `src/lib/storage.ts`*

1. The drop zone hands the file to the store's `scan` action.
2. The store checks the type (PDF, DOCX, TXT, MD) and size (25 MB) and uploads the file.
   Where it goes depends on the setup (`src/lib/storage.ts`):
   - **Local setup:** the file is sent to the server and saved in `.data/uploads/`.
   - **With a Vercel Blob token:** the file goes straight from the browser to private
     Blob storage. The server only issues a short-lived upload token; the file itself
     never passes through it. Serverless functions cap request bodies at 4.5 MB, and a
     PDF is often larger.
3. Files are saved under `<projectId>/case/…` or `<projectId>/work/…`, and the scan
   routes refuse any path outside the project's folder.

The "Try a sample" buttons skip the upload and use the built-in text in
`src/lib/sample.ts`.

## Step 2: extract requirements and deadlines

*Code: `src/app/api/projects/[id]/extract/route.ts`, `src/lib/ai.ts`, `src/lib/documents.ts`*

1. **Read the file** (`loadDocument`). A PDF is passed to the model as a file, so the
   model sees layout, tables and scanned pages. A Word file is flattened to text first.
   Plain text goes through unchanged.
2. **Ask the model for structured data.** The prompt explains what counts as a
   requirement and what counts as a deadline. The answer must match a schema
   (`extractionSchema`): a title, a summary, a list of deadlines and a list of
   requirements. The model cannot answer with free text, so there is nothing to parse
   and nothing to guess.
3. Each requirement and deadline carries a **verbatim quote from the case**. In the
   interface you can open a row and see where it came from. This is the main defence
   against the model making things up: every item is checkable.
4. **Stream while generating.** The model's answer arrives piece by piece. As soon as one
   list entry is finished, the server sends it to the browser, so rows appear one by one
   instead of after a ten-second wait.
5. **Save.** When the model is done, the validated result replaces the project's items
   in the database, and the project gets its title and summary.

Today's date is included in the prompt so that "9 December" resolves to the right year.

## Step 3: compare your work

*Code: `src/app/api/projects/[id]/compare/route.ts`, `src/lib/ai.ts`*

1. The saved requirements are loaded from the database and numbered `R1`, `R2`, ….
   Short references are cheaper than database ids and harder for a model to garble.
2. The model receives the numbered list and your document, and returns one verdict per
   requirement: **done**, **partial** or **missing**, plus one sentence of evidence and,
   when it is not done, one concrete next step.
3. The prompt tells the model to check thresholds literally. If the case asks for 20
   respondents and the work has 9, that is partial, not done.
4. Verdicts are streamed and saved one at a time, so the status marks fill in while you
   watch.

You can always overrule the model: click a status mark to tick an item off yourself.

## Step 4: deadlines to your calendar

*Code: `src/lib/calendar.ts`, `src/app/api/projects/[id]/calendar/route.ts`*

- **Add to Google Calendar** is a link to Google Calendar with the event pre-filled. It
  needs no sign-in to this app and no Google permissions.
- **Export all** downloads an `.ics` file with every deadline and a reminder one day
  ahead. Any calendar app can import it.

## How results reach the screen

*Code: `src/lib/http.ts`, `src/store/app-store.ts`*

Both scan routes answer with **newline-delimited JSON**: one small JSON object per line,
sent as it becomes available.

```
{"type":"status","message":"Extracting requirements and deadlines…"}
{"type":"item","item":{…}}
{"type":"item","item":{…}}
{"type":"done","project":{…}}
```

The Zustand store reads the lines and updates its state; React re-renders the rows.
If something fails halfway, an `error` line arrives, the message is shown, and the
store reloads the last saved state from the server.

Zustand holds what is on screen: the project list, the open project, scan progress and
the active filter. The database stays the source of truth. Only two preferences are kept
in the browser: which project was open and which filter was selected.

## Where data lives

*Code: `src/db/schema.ts`, `src/db/index.ts`, `src/lib/queries.ts`*

Three Postgres tables:

| Table | Holds |
| --- | --- |
| `projects` | name, summary, which files were scanned |
| `items` | requirements and deadlines, each with its quote, status, evidence and next step |
| `ai_runs` | one row per model call: model, tokens in and out, duration, success |

Locally the database is **PGlite**: Postgres compiled to WebAssembly, running inside the
Node process and stored in `.data/`. It needs no installation. Setting `DATABASE_URL`
switches the same code to a hosted Postgres.

## Choosing and guarding the model

*Code: `src/lib/ai.ts`*

- **Provider by configuration.** The app uses whichever credentials are present: an
  Anthropic key, a Google key, or the Vercel AI Gateway. Prompts and schemas are shared,
  so switching provider is an environment variable, not a code change.
- **Fallback.** Each provider has a primary and a lighter model. When the primary is
  overloaded, the scan retries on the lighter one, as long as nothing has been shown to
  the user yet (otherwise rows would appear twice).
- **Every call is recorded** in `ai_runs` (`src/lib/runs.ts`). The latest one is shown under the results, for
  example `compare · 9.0s · 1,912 tokens in, 842 out · gemini-flash-lite-latest`.

## What it deliberately does not do

- No accounts: it is a single-user tool.
- No Google sign-in: calendar links and `.ics` cover the need without it.
- No reading of code repositories: "your work" is a document.
