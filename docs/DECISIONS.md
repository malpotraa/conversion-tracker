# Design decisions

A log of the significant decisions in this codebase and why they were made.

## Data model

**One canonical name per conversion, plus per-platform aliases.**
The founding problem: platforms don't allow renaming historical conversion
setups, so names drift apart forever. Fighting that is futile — instead the
model embraces it: `Conversion.canonicalName` is the source of truth, and
`ConversionPlatformName` rows record what each platform actually calls it,
one row per (conversion, platform), unique on that pair.

**Platforms are a lookup table, not an enum.**
Call tracking tools, new ad networks, and one-off sources appear constantly.
`Platform` is a managed table (six built-ins seeded, custom ones addable)
rather than a hardcoded list, so adding a platform is a row, not a deploy.

**Clients scope their platforms (`ClientPlatform`).**
In the original spreadsheet every client showed every platform column. Here a
client starts with no platforms and users add only what the client runs on —
that join table drives which columns the conversions matrix renders.

**Relational SQL over a document store.**
The data is clients → conversions → platform names with cross-cutting queries
(reverse alias lookup, per-platform queues, facet filters). SQL makes all of
those trivial; Prisma keeps the schema in one file.

**Portable schema rules.**
No native enums (string fields + app-level constants), string arrays stored
as JSON text, only `@default(now())`/`@updatedAt` for time. This kept the
schema identical across the SQLite prototype and PostgreSQL production, and
the eventual engine switch was a provider swap plus one regenerated migration.

**Soft deletes + append-only audit log.**
Nothing is ever hard-deleted from the UI; clients and conversions archive.
Every create/update/archive writes an `AuditLog` row with actor, timestamp,
and a field-level `{from, to}` diff, in the same transaction as the change —
accountability was one of the original requirements.

## Workflow / pipeline

**Setup stages: `requested → gtm_done → live`.**
The team's real process is: a strategist requests a conversion on a set of
platforms → the data team builds it in Google Tag Manager → the platform's
owner creates it in the platform itself. A single stage field per
(conversion, platform) pair models this sequential flow exactly, and makes
"what's pending and whose move is it" a simple query — surfaced on the Setup
queue page, grouped by who acts next. An earlier boolean (`isSetUp`) was
migrated into the stage field (`true → live`, `false → requested`).

**`serverSideStatus` lives on the client.**
Server-side tracking is a per-client capability (none / pending / set up),
flagged by the strategist at client creation and flipped by the data team
when it's running. Client-level field, not a platform row.

**Strategists select platforms explicitly; names default to canonical.**
Requesting a conversion shouldn't require knowing what the platform will call
it. In the conversion drawer each platform has an include checkbox (new
conversions start with all client platforms selected); a blank name on a
selected platform falls back to the canonical name at save time. Naming a
platform the client doesn't have yet auto-adds it to the client in the same
transaction, with its own audit entry.

**Imported rows land as `live`.**
Spreadsheet migrations describe setups that already exist in reality, so the
CSV import marks them live rather than flooding the queue with false pending
work.

## Validation

**Hard rules for canonical names, soft warnings for platform names.**
The canonical name is ours to govern: ≤25 chars, letters/digits/underscores/
spaces, unique per client (case-insensitive), enforced server-side. Platform
names belong to external systems full of historical baggage — per-platform
rules (GA4 length/charset/reserved prefixes, Meta standard-event hints) are
warnings only, because legacy names that break today's rules must remain
storable.

## API conventions

Every mutating route handler: zod validation → Prisma transaction → audit
entry in the same transaction. Uniqueness conflicts return 409; blocked
operations (removing a platform still carrying names) return 409 with the
list of blockers so the UI can explain. Update schemas are written out
field-by-field rather than derived via zod's `.partial()` — see
ISSUES-FIXED.md for the data-loss bug that motivated this.

## Auth

**NextAuth v5 + Google, domain-restricted, fail-closed.**
Authentication is enforced whenever `NODE_ENV=production` — misconfiguration
locks everyone out rather than letting everyone in — and only verified Google
accounts on `ALLOWED_EMAIL_DOMAIN` are admitted (on top of an Internal OAuth
consent screen). Local development without credentials runs open with a
localStorage "actor" stub instead, so contributors don't need an OAuth client
to hack on the app, and API test scripts work headlessly. The audit actor is
the session email in production, the stub name in dev.

**Route protection in `src/proxy.ts`.**
Next.js 16 renamed the middleware convention to `proxy`; it guards every page
(redirect to sign-in) and API route (401 JSON) except `/api/auth/*` and
static assets.

## Deployment shape

**One container, standalone output, scale-to-zero.**
Next.js standalone tracing keeps the image small; Cloud Run with
min-instances 0 makes an internal tool nearly free. The database is plain
PostgreSQL, so nothing is provider-specific — any Docker host plus Postgres
works. Production seeding creates platforms only (`SEED_PLATFORMS_ONLY=1`);
real data arrives through the CSV import wizard, which is idempotent by
(client, canonical name) so re-runs never duplicate.
