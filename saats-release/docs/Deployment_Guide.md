# Deployment Guide

This guide deploys SAATS to three hosted services:

| Part | Service | Configuration file |
|---|---|---|
| Frontend | Netlify | `netlify.toml` (repository root) |
| Backend API | Render | `render.yaml` (repository root) |
| Database | Neon PostgreSQL | Connection string from the Neon console |

You need accounts on all three services, a Git repository containing this project (GitHub is simplest), and an SMTP account if email should be sent.

## 0. Before you start

1. Push the project to a GitHub repository. Make sure `.env` files and `node_modules` are not committed (`.gitignore` already excludes them).
2. Confirm locally that the test suite passes: `cd backend && npm test`.
3. Choose names. In this guide the Render service is `saats-api` and the Netlify site is `saats`. Your URLs will differ.

## 1. Database on Neon

1. Sign in to Neon and create a project. Choose PostgreSQL 16 and a region close to your users.
2. Open the project's **Connection details** and copy the connection string. It looks like:
   `postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`
3. Load the schema from your machine:
   ```bash
   psql "postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require" -f db/schema.sql
   ```
   Fresh databases need only `schema.sql`. Databases created from an older version need the migration files in `db/migrations/` applied in order.
4. Seed the demonstration data (optional, see `Demo_Accounts.md`):
   ```bash
   cd backend
   npm install
   DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require" \
   DATABASE_SSL=true JWT_SECRET="$(openssl rand -hex 32)" npm run seed
   ```
5. Keep the connection string. You will paste it into Render in step 2.

**Neon notes.** Free projects suspend after a period of inactivity and wake on the next connection, which adds a short delay to the first request. Use the pooled connection string if you expect many concurrent connections.

## 2. Backend on Render

1. In Render, choose **New → Blueprint**, connect your GitHub repository, and select the branch.
2. Render reads `render.yaml` and proposes a web service named `saats-api`. Accept it.
3. Fill in the variables marked as manual (`sync: false`):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon connection string from step 1 |
   | `CORS_ORIGIN` | Your Netlify URL, for example `https://saats.netlify.app` |
   | `APP_URL` | The same Netlify URL |
   | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Your SMTP provider's details (optional) |

   `JWT_SECRET` is generated automatically. `DATABASE_SSL` is set to `true` by the blueprint.
4. Deploy. When the build finishes, open `https://saats-api.onrender.com/api/health` (use your own service URL). You should see `{"ok":true,"service":"saats-api"}`.
5. Open `https://<your-service>.onrender.com/api/docs` to confirm Swagger loads.

**Render notes.**
- The free plan spins the service down after inactivity. The first request after a pause can take up to a minute.
- The file system is temporary. Uploaded submissions and evidence are lost when the service restarts or redeploys. For a live system, use a paid persistent disk or move uploads to object storage. This limitation is documented in the Project Report.
- Do not change `JWT_SECRET` after users have signed in, or they will all be signed out.

## 3. Frontend on Netlify

1. Edit `netlify.toml` and replace the placeholder host in the `/api/*` redirect with your Render URL:
   ```toml
   to = "https://saats-api.onrender.com/api/:splat"
   ```
   Commit and push the change.
2. In Netlify, choose **Add new site → Import an existing project**, connect the repository, and deploy. Netlify reads the build command and publish folder from `netlify.toml`, so no other settings are needed.
3. Open the site. The sign-in page should load, and sign-in requests go to `/api/...`, which Netlify forwards to Render.

**Why the proxy.** The browser only talks to the Netlify address. Netlify forwards API calls to Render, so the browser sees one origin and CORS is not involved. The `Authorization` header and file uploads pass through unchanged.

## 4. Post-deployment checks

Work through this list once deployment completes:

- [ ] Sign in as `buhari@saats.test` and see the dashboard.
- [ ] Sign in as `lecturer@saats.test`, enter a score, and see it appear in the grade grid.
- [ ] Start a QR session on a phone over HTTPS and check in as a student.
- [ ] Sign in as `admin@saats.test` and open the audit log.
- [ ] Request a password reset. The email arrives if SMTP is configured.
- [ ] Open `/about` and check that the members and sections display.
- [ ] Check that refreshing on `/records` loads the page (the SPA redirect works).
- [ ] Set `CORS_ORIGIN` and `APP_URL` to the final Netlify URL if you changed it after step 2.
- [ ] After the demonstration, change the demo passwords or disable the demo accounts.

## 5. Updating

Push to the connected branch. Netlify and Render rebuild automatically. For schema changes, apply the new SQL file to Neon first, then deploy the code that depends on it.

## 6. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `/api/...` returns 502 or 503 from the Netlify site | Render is starting after inactivity, or the redirect host is wrong. Check the URL in `netlify.toml` and wait a minute. |
| Sign-in fails on the deployed site but works locally | Check `DATABASE_URL` and that `DATABASE_SSL=true` is set on Render. Check the seed ran against Neon. |
| The API log shows "JWT_SECRET must be set" | `JWT_SECRET` is missing or shorter than 32 characters in production. |
| Browser shows CORS errors | Calls are going directly to Render rather than through Netlify. Use relative `/api` calls, and check `CORS_ORIGIN`. |
| Every user is blocked by "Too many requests" | Confirm `trust proxy` is active (it is set in `backend/src/index.ts`) so limits apply per client rather than per proxy. |
| Camera does not work on the QR screen | The site must be served over HTTPS. Netlify provides this automatically. |
| Password reset link does not work | `APP_URL` must match the Netlify address exactly, including `https://`. |
| Neon connection errors | Confirm `sslmode=require` is in the connection string and the project is not suspended. |
