# Issues found and fixed

Real defects hit during development and deployment, kept here because several
are the kind that bite anyone building a similar stack.

## 1. zod `.partial()` silently wiped data on partial updates

**Symptom:** archiving a client (a PATCH sending only `{status}`) also erased
its secondary domains. The audit log made it visible: the archive entry
recorded a `secondaryDomains` change nobody made.

**Cause:** update schemas were derived with `clientCreateSchema.partial()`.
In zod v4, `.partial()` still applies `.default()` values for keys absent
from the input — so a status-only PATCH arrived at the handler with
`secondaryDomains: []` (and conversion updates would have had
`isPrimary: false`, `status: "active"`) injected, which the handler then
faithfully persisted.

**Fix:** update schemas are written out explicitly with every field
`.optional()` and **no defaults**, so absent keys stay absent. Regression
checks assert that archive/restore round-trips preserve untouched fields.

## 2. Search silently became case-sensitive on PostgreSQL

**Symptom:** searching "abode" found "Abode Crafted Wood Furnishings" on the
SQLite prototype but nothing on PostgreSQL.

**Cause:** SQLite's `LIKE` is case-insensitive for ASCII; Postgres's isn't.
Prisma's `contains` maps to `LIKE` on both.

**Fix:** `mode: "insensitive"` on every string search filter. Caught by
running the full API verification suite immediately after the engine switch —
the reason local dev now runs the same engine as production.

## 3. Windows npm produced a lockfile that broke `npm ci` on Linux

**Symptom:** Docker builds failed with `npm ci` complaining
`Missing: @emnapi/runtime from lock file` — but `npm install` locally showed
nothing wrong, and even regenerating the lockfile didn't help.

**Cause:** a known npm bug: platform-specific optional dependencies that
aren't installed on the generating platform (Linux-only WASM fallbacks, on a
Windows machine) can be omitted from the lockfile entirely. The lockfile then
fails strict validation on any Linux builder.

**Fix:** regenerate `package-lock.json` *inside a Linux container*
(`docker run --rm -v .:/app -w /app node:22-slim npm install --package-lock-only`)
and pin the affected packages (`@emnapi/core`, `@emnapi/runtime`) as explicit
`optionalDependencies` so Windows regenerations can't drop them again. This
regressed once (any `npm install <pkg>` on Windows rewrites the lockfile) —
if CI starts failing on `npm ci` after adding a dependency from Windows,
rerun the container regeneration.

## 4. Sign-in links pointed at `0.0.0.0:8080` behind Cloud Run

**Symptom:** after deploying, the sign-in redirect carried
`callbackUrl=https://0.0.0.0:8080/`, and clicking "Sign in with Google" led
to `https://0.0.0.0:8080/api/auth/signin/google` — `ERR_ADDRESS_INVALID`.

**Cause:** behind Cloud Run's proxy, the request URL the app sees reflects
the container's bind address, not the public host. Both the route-protection
redirect (`req.nextUrl.href`) and NextAuth's own URL generation picked it up.

**Fix:** two parts — the proxy passes a *relative* `callbackUrl`
(`pathname + search`), and `AUTH_URL` is set on the service so Auth.js knows
its public base. `AUTH_URL` is documented as required in deployment.

## 5. Secrets created from PowerShell carried CRLF — `invalid_client`

**Symptom:** Google's OAuth screen: "The OAuth client was not found.
Error 401: invalid_client" — with a client ID that looked correct.

**Cause:** the secret was piped in from PowerShell, where `echo` has no `-n`
flag and the pipeline appends Windows line endings. The stored client ID
ended in `\r\r`, and Google compares byte-for-byte. (Inspecting the secret
with `| cat -A` made it obvious: `...googleusercontent.com^M^M`.)

**Fix:** strip and re-add
(`gcloud secrets versions access latest --secret=NAME | tr -d '\r\n' | gcloud secrets versions add NAME --data-file=-`),
roll a new revision, and create secrets from a Unix-y shell in the first
place. A placeholder left unsubstituted in `DATABASE_URL` (`/DB` instead of
the real database name) was caught in the same debugging session via
Prisma's `Database "DB" does not exist`.

## 6. First deploy: "Permission denied on secret"

**Symptom:** `gcloud run deploy` failed referencing the secret env var.

**Cause:** the Cloud Run runtime service account has no Secret Manager access
by default.

**Fix:** grant `roles/secretmanager.secretAccessor` to the runtime service
account on each secret (scoped per-secret, not project-wide). Documented in
DEPLOYMENT.md step 3.

## 7. Assorted platform gotchas

- **Next.js 16 renamed `middleware.ts` to `proxy.ts`** — route protection
  lives in `src/proxy.ts` with a default export; the old convention is
  deprecated. (Also: two dev servers can't share one project directory.)
- **`prisma migrate dev` refuses non-interactive terminals** — migrations in
  scripted environments are authored via `prisma migrate diff --script` into
  a hand-named migration folder, then applied with `prisma migrate deploy`.
- **PowerShell splits unquoted comma lists** — gcloud flags like
  `--set-secrets A=a:latest,B=b:latest` must be double-quoted in PowerShell
  or gcloud crashes with "Invalid secret spec".
