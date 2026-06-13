# career-query

Discover companies hiring for your target roles by scraping **direct company career pages** (not Indeed, LinkedIn, or other job aggregators). Results are stored in Neon PostgreSQL and new matches trigger email digests via Resend.

## How it works

1. **Discover** — SerpAPI queries Google (United States) for each title in `JOB_TITLES` combined with `INDUSTRY`, filtering to company-owned `/careers` pages. Browser-based discovery (Brave/DuckDuckGo) is available as a fallback.
2. **Scrape** — Playwright visits each discovered career page, extracts job listings, and filters by your configured titles and optional `LOCATION`.
3. **Notify** — Emails new matches via Resend (Playwright, API, and LLM scrapes). Duplicate notifications for the same role at the same company are suppressed for 30 days (configurable).

Cron runs hourly on Vercel but only executes scrapes at **6am, 10am, 2pm, and 6pm Mountain Time**.

## Environment variables

Copy [`.env.example`](.env.example) to `.env` and fill in values:

| Variable | Required | Description |
|----------|----------|-------------|
| `INDUSTRY` | Yes | Target industry (e.g. `healthcare technology`) |
| `JOB_TITLES` | Yes | Comma-separated roles (e.g. `Full Stack Engineer,Frontend Engineer`) |
| `LOCATION` | No | Only keep jobs matching this location (e.g. `Remote`) — matched against scraped location and job title |
| `DISCOVERY_METHOD` | No | `serpapi` (default) or `browser` |
| `SERPAPI_API_KEY` | Yes* | SerpAPI key — required when `DISCOVERY_METHOD=serpapi` |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string |
| `RESEND_API_KEY` | Yes | Resend API key |
| `NOTIFICATION_EMAIL` | Yes | Digest recipient |
| `RESEND_FROM_EMAIL` | Yes | Verified Resend sender |
| `CRON_SECRET` | Yes | Bearer token for `/scrape`, `/llm-scrape`, and cron routes |
| `GEMINI_API_KEY` | Yes** | Google Gemini API key — required for `llm-scrape` |
| `GEMINI_MODEL` | No | Gemini model name (default `gemini-2.0-flash`) |
| `GEMINI_PROMPT` | No | Override the default LLM scrape prompt |
| `MAX_COMPANIES_PER_RUN` | No | Cap discovered companies per run (default `50`) |
| `NOTIFICATION_COOLDOWN_DAYS` | No | Suppress repeat emails within N days (default `30`) |

SerpAPI searches always use `location=United States`, `hl=en`, `gl=us`, and `google_domain=google.com`.

On Vercel, also set `AWS_LAMBDA_JS_RUNTIME=nodejs22.x` in the project dashboard for Playwright/Chromium support.

## Local development

```bash
npm install
npx playwright install chromium   # required for career page scraping
cp .env.example .env
npm run db:migrate
npm run dev                     # http://localhost:3000
npm run api-scrape              # SerpAPI discovery + Playwright scrape (default)
npm run browser-scrape          # Brave/DuckDuckGo discovery + Playwright scrape
npm run llm-scrape              # Gemini LLM job search, store + email results
npm run scrape                  # alias for api-scrape
```

### API routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | — | Liveness check |
| `GET` | `/jobs` | — | Stored companies and postings (`?jobTitle=` optional filter) |
| `POST` | `/scrape` | `Authorization: Bearer $CRON_SECRET` | Manual scrape trigger |
| `POST` | `/llm-scrape` | `Authorization: Bearer $CRON_SECRET` | Gemini LLM job search, store + email |

** `GEMINI_API_KEY` required only for `/llm-scrape` and `npm run llm-scrape`.

## Deploy to Vercel

1. Create a [Neon](https://neon.tech) project and run `npm run db:migrate` against it.
2. Create a [Resend](https://resend.com) account and verify your sending domain.
3. Get a [SerpAPI](https://serpapi.com) key and set `SERPAPI_API_KEY` + `DISCOVERY_METHOD=serpapi`.
4. Import the repo in Vercel and set all env vars from `.env.example`.
5. Set `AWS_LAMBDA_JS_RUNTIME=nodejs22.x` in Vercel → Settings → Environment Variables.
6. Deploy to production — cron appears under **Settings → Cron Jobs** (production only).
7. Trigger a manual scrape:

```bash
curl -X POST https://your-app.vercel.app/scrape \
  -H "Authorization: Bearer $CRON_SECRET"
```

## Project structure

```
api/           Vercel serverless entry points
src/
  db/          TypeORM entities, migrations, queries
  scrapers/    SerpAPI + browser discovery, Playwright career page parsers
  services/    Scrape orchestrator, LLM scrape, Resend notifications
  routes/      Express route handlers
```

## Tech stack

- Node.js 22, Express, TypeScript
- SerpAPI (Google search discovery)
- Playwright (`playwright-core` + `@sparticuz/chromium` on Vercel)
- PostgreSQL via Neon + TypeORM
- Resend for email
- Google Gemini for LLM-based job discovery
- Vercel cron + serverless functions
