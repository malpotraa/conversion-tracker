# Conversion Tracker

A self-hosted web app for marketing teams that tracks **conversion naming across ad and analytics platforms** — replacing the shared spreadsheet where this usually lives.

The core problem it solves: a conversion is called `contact_form_submission` in your naming convention, `generate_lead` in GA4, `Contact Form - Website` in Google Ads, and `Lead` in Meta — and historical setups can never be renamed. Conversion Tracker stores **one canonical name** per conversion and maps it to what every platform actually calls it, so anyone can answer "what is `FormSubmit_v2` in Google Ads?" in seconds.

## Features

- **Canonical names + platform aliases** — one source-of-truth name per conversion, any number of per-platform names, each explicitly tagged with its platform.
- **Per-client platform scoping** — clients only show the platforms they actually use; the conversions matrix grows a column per platform.
- **Setup pipeline tracking** — every conversion–platform pair moves through `Requested → GTM done → Live`, modeling the real workflow (strategist requests → data team builds it in Google Tag Manager → platform owner creates it on the platform). A global **Setup queue** page shows exactly what's waiting on whom.
- **Server-side tracking status** per client (`none / pending / set up`).
- **Reverse lookup search** — global search matches client names, canonical names, *and* platform aliases, and deep-links to the owning conversion.
- **Validation** — hard rules for canonical names (≤25 chars, letters/digits/underscores/spaces); per-platform soft warnings (GA4 format rules, Meta standard-event hints) that never block saving legacy names.
- **Audit history** — append-only log of every create/update/archive with actor and field-level diffs, shown as a History panel per client.
- **CSV import/export** — one-time spreadsheet migration (idempotent by client + canonical name; re-import never duplicates) and one-click export back to a sheet.
- **Primary conversion & GTM bundle flags**, conversion lifecycle statuses (`planned / active / paused / archived`), soft deletes everywhere.
- **Optional Google sign-in** restricted to a single Workspace domain (NextAuth v5); runs open in local development.

## Tech stack

Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Prisma · PostgreSQL · NextAuth v5 · Vitest · Docker

One codebase for UI and API (Next.js route handlers), one container to deploy.

## Quick start

Prerequisites: **Node.js 20+** and **Docker** (for the local PostgreSQL).

```bash
git clone git@github.com:malpotraa/conversion-tracker.git
cd conversion-tracker
npm install

# local PostgreSQL on :5433
docker compose up -d

cp .env.example .env

# create schema + demo data (3 sample clients, 6 platforms)
npx prisma migrate deploy
npm run db:seed

npm run dev
```

Open http://localhost:3000. In local development there is no login — pick a name in the top-right ("Who's editing?") so the audit history knows who you are.

### Running tests

```bash
npm test            # unit tests (vitest)
npx tsc --noEmit    # type check
```

## Configuration

All configuration is via environment variables (`.env` locally):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. The default in `.env.example` matches `docker-compose.yml`. |
| `AUTH_SECRET` | prod | Random 32+ byte secret for session JWTs (`openssl rand -base64 32`). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | prod | Google OAuth client credentials. Setting `GOOGLE_CLIENT_ID` locally also turns auth on in dev. |
| `ALLOWED_EMAIL_DOMAIN` | prod | Workspace domain allowed to sign in (e.g. `example.com`). With auth enabled and no domain set, **all sign-ins are rejected** (fail closed). |
| `AUTH_URL` | prod | Public base URL of the deployment (required behind proxies like Cloud Run, where the app cannot infer its own address). |
| `SEED_PLATFORMS_ONLY` | no | Set to `1` to make `npm run db:seed` create only the built-in platforms and no demo clients — use this for production; real data comes in via the CSV import wizard. |

**Auth model:** authentication is enforced whenever `NODE_ENV=production` (fail closed — missing credentials lock everyone out, never let everyone in) or when `GOOGLE_CLIENT_ID` is set in development. Plain local dev runs open with the actor picker stub. The sign-in callback only admits verified Google accounts on `ALLOWED_EMAIL_DOMAIN`.

## CSV import format

The import wizard accepts the spreadsheet shape most teams already have:

```
client_type, account_lead, client, canonical_name, is_primary, in_meta_bundle,
notes, meta_name, google_ads_name, ga4_name, linkedin_name, x_name
```

Creating a client auto-adds exactly the platforms that have at least one non-empty name column. Rows that break naming rules are imported anyway and flagged in a warning list. Export produces the same shape, one row per conversion.

## Deploying to the cloud

The app builds into a single container (`Dockerfile`, Next.js standalone output) and runs anywhere Docker + PostgreSQL are available.

**→ Full step-by-step guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** (Google Cloud Run + Cloud SQL — including every sharp edge we hit deploying it).

The short version:

1. Create a Cloud SQL PostgreSQL instance, a database, and a user.
2. Store `DATABASE_URL`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in Secret Manager and grant the Cloud Run service account `secretAccessor` on each.
3. Migrate + seed through the Cloud SQL Auth Proxy: `npx prisma migrate deploy`, then `SEED_PLATFORMS_ONLY=1 npm run db:seed`.
4. `gcloud builds submit` + `gcloud run deploy` with the Cloud SQL instance attached, the secrets mounted, and `AUTH_URL` + `ALLOWED_EMAIL_DOMAIN` set as env vars.
5. Create the Google OAuth client (Internal consent screen, redirect URI `https://<service-url>/api/auth/callback/google`), sign in, and load your data via `/import`.

## Project structure

```
prisma/            schema, migrations (PostgreSQL), seed
src/app/           pages (App Router) + API route handlers under app/api/
src/components/    UI components (conversions matrix, drawer, dialogs, shell)
src/lib/           validation rules, audit diff helper, zod schemas, types
src/auth.ts        NextAuth v5 config (Google, domain-restricted)
src/proxy.ts       route protection (Next 16's middleware)
docs/              deployment guide, design decisions, issues log
```

More background reading:

- [docs/DECISIONS.md](docs/DECISIONS.md) — why the data model, validation, pipeline, and auth work the way they do.
- [docs/ISSUES-FIXED.md](docs/ISSUES-FIXED.md) — real bugs found and fixed during development (some are useful war stories: zod `.partial()` data loss, Windows npm lockfile corruption, proxy host leaks).

## Contributing

Issues and pull requests are welcome. Before opening a PR:

1. `npm test` and `npx tsc --noEmit` must pass.
2. Keep the Prisma schema portable (string fields + app-level constants instead of native enums; JSON stored as text).
3. Every mutating API route validates with zod, runs in a transaction, and writes an audit entry — new routes should too.

## License

[MIT](LICENSE) © Abhishek Malpotra
