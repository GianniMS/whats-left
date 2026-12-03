<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" alt="What's Left" width="260">
  </picture>
</p>

You get an assignment brief of six pages and somewhere in there are thirteen things you
have to hand in and five dates you can't miss. What's Left reads the brief and turns it
into a checklist. Then you give it your draft and it tells you, per requirement, whether
it's done, half done or missing, and what to do next.

![Screenshot of What's Left](docs/screenshot.png)

## What it does

- Reads a case or assignment (PDF, DOCX, TXT or MD) and lists the requirements and deadlines.
- Shows the sentence from the case each item came from, so you can check it yourself.
- Compares your own work against the list. "At least 5 sources" with 2 sources counts as
  partly done, not done.
- Adds deadlines to Google Calendar, or exports them all as one `.ics` file.
- Lets you tick things off by hand when you disagree with the verdict.

## Install

You need [Node.js](https://nodejs.org) 22 or newer and an API key for Google Gemini or
Anthropic Claude. Gemini has a free tier, which is enough to try the app.

```bash
git clone https://github.com/GianniMS/whats-left.git
cd whats-left
npm install
cp .env.example .env.local
```

## Add your API key

Open `.env.local` and paste your key after one of these two lines:

```bash
GOOGLE_GENERATIVE_AI_API_KEY=your-key-here
# or
ANTHROPIC_API_KEY=your-key-here
```

Where to get one:

- Gemini: https://aistudio.google.com/apikey
- Claude: https://console.anthropic.com/settings/keys

`.env.local` is in `.gitignore`, so the key never ends up in a commit.

## Run

```bash
npm run dev
```

Open http://localhost:3000, start a project and drop in a file. No files at hand? Use
the "Try a sample" buttons, or the example brief and half-finished paper in
[`samples/`](samples).

That's the whole setup. The database (PGlite, a Postgres that runs inside Node) and your
uploaded files live in the `.data/` folder. Delete that folder to start over.

## Settings

Everything except the API key is optional.

| Variable | What it does |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Use Gemini |
| `ANTHROPIC_API_KEY` | Use Claude. Wins when both keys are set |
| `AI_MODEL` | Use a specific model instead of the default |
| `DATABASE_URL` | Use a hosted Postgres instead of the local database |
| `BLOB_READ_WRITE_TOKEN` | Store uploads in Vercel Blob instead of on disk |

## Deploying to Vercel

The local database and the uploads folder don't exist on a serverless host, so a
deployment needs two extra things: a Postgres database (set `DATABASE_URL`; the Neon
integration does this for you) and a private Blob store (sets `BLOB_READ_WRITE_TOKEN`).
Add your API key as an environment variable as well. Migrations run during the build.

There is no login. Anyone with the URL can see and edit every project, so don't deploy
it publicly as is.

## How it's built

Next.js 16 and React 19, Tailwind CSS 4, Zustand for client state, Drizzle ORM on
Postgres, and the AI SDK for the two model calls (extract and compare). Results are
streamed, so rows show up while the model is still writing.

[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) walks through each step and points to the
code behind it.

```
src/app/api        route handlers: projects, items, upload, extract, compare, calendar
src/lib/ai.ts      prompts, schemas and the two model calls
src/lib/storage.ts where uploaded files are kept
src/db             Drizzle schema and connection
src/store          Zustand store
src/components     UI
drizzle/           SQL migrations
samples/           an example case and a draft that covers about half of it
```

## License

[MIT](LICENSE)
