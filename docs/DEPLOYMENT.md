# Deploying to Google Cloud Run + Cloud SQL

The app is one container (Next.js standalone) talking to PostgreSQL, so it runs anywhere — this guide covers the Google Cloud Run + Cloud SQL pairing, which keeps a low-traffic internal tool close to free (Cloud Run scales to zero; the smallest Cloud SQL tier is ~USD 8–10/month).

Substitute your own values throughout:

```
PROJECT   = your GCP project id
REGION    = your region (use the same one everywhere)
INSTANCE  = Cloud SQL instance name
CONN      = PROJECT:REGION:INSTANCE      (the "connection name")
DB        = database name
DBUSER    = database user
DOMAIN    = your Google Workspace domain
```

## 1. Project setup (one-time)

```bash
gcloud config set project PROJECT
gcloud services enable run.googleapis.com sqladmin.googleapis.com \
  secretmanager.googleapis.com artifactregistry.googleapis.com \
  cloudbuild.googleapis.com
gcloud artifacts repositories create apps --repository-format=docker --location=REGION
```

## 2. Cloud SQL (PostgreSQL)

```bash
gcloud sql instances create INSTANCE \
  --database-version=POSTGRES_16 --edition=enterprise \
  --tier=db-f1-micro --region=REGION --storage-size=10GB
gcloud sql databases create DB --instance=INSTANCE
gcloud sql users create DBUSER --instance=INSTANCE --password='<STRONG_PW>'
```

## 3. Secrets

> **Run these from a Unix-y shell (Git Bash on Windows), not PowerShell.**
> PowerShell's `echo` has no `-n` flag and its pipe appends CRLF line endings;
> a secret ending in `\r` produces baffling errors later (Google rejects the
> OAuth client with `invalid_client`). If a secret was created from
> PowerShell, clean it:
> `gcloud secrets versions access latest --secret=NAME | tr -d '\r\n' | gcloud secrets versions add NAME --data-file=-`

```bash
echo -n "postgresql://DBUSER:<STRONG_PW>@localhost/DB?host=/cloudsql/CONN" \
  | gcloud secrets create DATABASE_URL --data-file=-
openssl rand -base64 32 | gcloud secrets create AUTH_SECRET --data-file=-
echo -n "<client-id>"     | gcloud secrets create GOOGLE_CLIENT_ID --data-file=-
echo -n "<client-secret>" | gcloud secrets create GOOGLE_CLIENT_SECRET --data-file=-
```

Double-check you substituted every placeholder in `DATABASE_URL` — a literal
`/DB` left in the URL shows up later as Prisma's `Database "DB" does not exist`.

Grant the Cloud Run runtime service account access to each secret (without
this the deploy fails with "Permission denied on secret"):

```bash
PROJECT_NUMBER=$(gcloud projects describe PROJECT --format='value(projectNumber)')
for s in DATABASE_URL AUTH_SECRET GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET; do
  gcloud secrets add-iam-policy-binding $s \
    --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"
done
```

## 4. Migrate + seed the cloud database

Via the [Cloud SQL Auth Proxy](https://cloud.google.com/sql/docs/postgres/sql-proxy)
(needs Application Default Credentials — run `gcloud auth application-default login` once):

```bash
cloud-sql-proxy CONN --port 5434          # terminal 1, keep running

# terminal 2, from the repo root:
DATABASE_URL="postgresql://DBUSER:<STRONG_PW>@localhost:5434/DB" npx prisma migrate deploy
SEED_PLATFORMS_ONLY=1 DATABASE_URL="postgresql://DBUSER:<STRONG_PW>@localhost:5434/DB" npm run db:seed
```

Production seeds **platforms only** — real data comes in through the `/import`
CSV wizard once the app is up. Do this step *before* the first deploy, or the
app will 500 on every query.

## 5. OAuth client

1. Console → APIs & Services → **OAuth consent screen** → User type **Internal**
   (this alone restricts sign-in to your Workspace).
2. Credentials → **Create OAuth client ID** → Web application → authorized
   redirect URI: `https://<cloud-run-url>/api/auth/callback/google`.
   You won't know the exact URL until after the first deploy — deploy first,
   then set the redirect URI to match. Google requires an *exact* match; a
   `redirect_uri_mismatch` error page tells you the URI it wanted.

## 6. Build + deploy

```bash
gcloud builds submit --tag REGION-docker.pkg.dev/PROJECT/apps/conversion-tracker:v1

gcloud run deploy conversion-tracker \
  --image REGION-docker.pkg.dev/PROJECT/apps/conversion-tracker:v1 \
  --region REGION \
  --add-cloudsql-instances CONN \
  --set-secrets "DATABASE_URL=DATABASE_URL:latest,AUTH_SECRET=AUTH_SECRET:latest,GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest" \
  --set-env-vars "AUTH_URL=https://<cloud-run-url>,ALLOWED_EMAIL_DOMAIN=DOMAIN" \
  --min-instances 0 --max-instances 2 --memory 512Mi \
  --allow-unauthenticated
```

Notes learned the hard way:

- **`AUTH_URL` is required.** Behind Cloud Run's proxy the app cannot infer its
  public address; without it, sign-in links point at the container-internal
  `0.0.0.0:8080`. (First deploy is a chicken-and-egg: deploy once, read the
  service URL, then update `AUTH_URL` — `gcloud run services update ... --set-env-vars` —
  and the OAuth redirect URI.)
- **`ALLOWED_EMAIL_DOMAIN` is required** — with auth on and no domain, every
  sign-in is rejected by design.
- `--allow-unauthenticated` is correct here: the app enforces its own Google
  sign-in. Keep the service closed (`--no-allow-unauthenticated`) only while
  the database/auth setup is still in progress.
- In **PowerShell**, quote any flag value containing commas
  (`--set-secrets "A=a:latest,B=b:latest"`) or PowerShell splits it into an
  array and gcloud crashes with "Invalid secret spec".
- If startup fails on the database connection, the runtime service account may
  need `roles/cloudsql.client` on the project.

## 7. Load real data

Sign in → `/import` → upload your spreadsheet CSV → review the dry-run
preview → confirm. Import is idempotent by (client, canonical name), so
re-running is always safe.

## 8. CI/CD (optional)

Connect the GitHub repo in Cloud Build → Triggers, and add a `cloudbuild.yaml`:

```yaml
steps:
  - name: gcr.io/cloud-builders/docker
    args: [build, -t, REGION-docker.pkg.dev/$PROJECT_ID/apps/conversion-tracker:$SHORT_SHA, .]
  - name: gcr.io/cloud-builders/docker
    args: [push, REGION-docker.pkg.dev/$PROJECT_ID/apps/conversion-tracker:$SHORT_SHA]
  - name: gcr.io/google.com/cloudsdktool/cloud-sdk
    entrypoint: gcloud
    args: [run, deploy, conversion-tracker,
           --image, REGION-docker.pkg.dev/$PROJECT_ID/apps/conversion-tracker:$SHORT_SHA,
           --region, REGION]
images:
  - REGION-docker.pkg.dev/$PROJECT_ID/apps/conversion-tracker:$SHORT_SHA
```

The Cloud Build service account needs Cloud Run Admin, Service Account User,
and Artifact Registry Writer. For schema changes, run
`npx prisma migrate deploy` against Cloud SQL (step 4) *before* deploying app
code that depends on the new schema.

## 9. Operations

```bash
# rollback = shift traffic to a previous revision
gcloud run revisions list --service conversion-tracker --region REGION
gcloud run services update-traffic conversion-tracker --region REGION \
  --to-revisions <good-revision>=100

# logs
gcloud run services logs read conversion-tracker --region REGION
```

Cloud SQL takes automatic daily backups by default. The `/import` page's
**Export CSV** button is the escape hatch — anyone can pull the full dataset
back into a spreadsheet at any time.
