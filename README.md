# career-query

Discover job postings for your target roles using **Google Gemini**, store results in Neon PostgreSQL, and email new matches via Resend.

## How it works

1. **Discover** — Gemini searches for jobs matching `JOB_TITLES`, `INDUSTRY`, and optional `LOCATION`.
2. **Store** — Results are saved to `companies` and `job_postings`.
3. **Notify** — New matches trigger email digests via Resend. Duplicate notifications for the same role at the same company are suppressed for 30 days (configurable).
4. **Dead jobs digest** — A daily email summarizing dead job links found that day is sent via Resend (trigger with `POST /dead-jobs-digest`).

Schedule scrapes and the dead jobs digest with an external cron service (e.g. [cron-job.org](https://cron-job.org)) hitting the POST routes below.

## Environment variables

Copy [`.env.example`](.env.example) to `.env` and fill in values:

| Variable | Required | Description |
|----------|----------|-------------|
| `INDUSTRY` | Yes | Target industry (e.g. `healthcare technology`) |
| `JOB_TITLES` | Yes | Comma-separated roles (e.g. `Full Stack Engineer,Frontend Engineer`) |
| `LOCATION` | No | Location filter for `/jobs` and notifications (e.g. `Remote`) |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string |
| `RESEND_API_KEY` | Yes | Resend API key |
| `NOTIFICATION_EMAIL` | Yes | Digest recipient |
| `RESEND_FROM_EMAIL` | Yes | Verified Resend sender |
| `CRON_SECRET` | Yes | Bearer token for `/scrape` and `/dead-jobs-digest` |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `GEMINI_MODEL` | No | Gemini model name (default `gemini-flash-latest`) |
| `GEMINI_PROMPT` | No | Override the default LLM scrape prompt |
| `MAX_COMPANIES_PER_RUN` | No | Max jobs requested per run (default `15`) |
| `NOTIFICATION_COOLDOWN_DAYS` | No | Suppress repeat emails within N days (default `30`) |

## Local development

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run dev          # http://localhost:3000
npm run llm-scrape   # Gemini job search, store + email
npm run scrape       # alias for llm-scrape
```

### API routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | — | Liveness check |
| `GET` | `/jobs` | — | Stored companies and postings (`?jobTitle=` optional filter) |
| `POST` | `/scrape` | `Authorization: Bearer $CRON_SECRET` | Manual LLM scrape trigger |
| `POST` | `/dead-jobs-digest` | `Authorization: Bearer $CRON_SECRET` | Manual dead jobs digest email |

## Deploy to Vercel

The app is a single Express server (`src/server.ts`). Locally it listens on a port; on Vercel all routes are forwarded to that server entry point.

1. Create a [Neon](https://neon.tech) project and run `npm run db:migrate` against it.
2. Create a [Resend](https://resend.com) account and verify your sending domain.
3. Get a [Gemini API key](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY`.
4. Import the repo in Vercel and set all env vars from `.env.example`.
5. Deploy to production.
6. Schedule cron jobs (e.g. cron-job.org) or trigger manually:

```bash
curl -X POST https://your-app.vercel.app/scrape \
  -H "Authorization: Bearer $CRON_SECRET"

curl -X POST https://your-app.vercel.app/dead-jobs-digest \
  -H "Authorization: Bearer $CRON_SECRET"
```

## Project structure

```
src/
  server.ts    Express entry (local server + Vercel deploy)
  app.ts       Route definitions
  db/          TypeORM entities, migrations, queries
  matching/    Job title and location matching helpers
  services/    LLM scrape + Resend notifications
  routes/      Express route handlers
```

## Tech stack

- Node.js 22, Express, TypeScript
- Google Gemini for job discovery
- PostgreSQL via Neon + TypeORM
- Resend for email
- Vercel (Express server) + external cron (e.g. cron-job.org)
