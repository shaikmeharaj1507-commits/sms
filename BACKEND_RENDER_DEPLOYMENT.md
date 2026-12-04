# Backend Deployment Guide (Render — `server/`)

This document provides a complete, step-by-step guide to deploying the **Edu Sync AI** Node.js/Express backend (`server/`) on **Render**, connected to **MongoDB Atlas** and paired with the Vercel-hosted React frontend (`client/`).

> **Recommended Order:** Deploy the **Backend on Render first** so you have the live `https://<your-service>.onrender.com` API URL before configuring `VITE_API_BASE_URL` on Vercel.

---

## 1. Architecture & Repository Configuration

- **Service Directory:** `server/`
- **Entry Point:** [src/server.js](file:///c:/valli/sms/server/src/server.js) (`npm start` → `node src/server.js`)
- **Runtime:** Node.js `18+` with Express `4.21.2` and Mongoose `8.12.1`
- **Existing Blueprint:** [render.yaml](file:///c:/valli/sms/render.yaml) is already present at the repository root
- **Base API Prefix:** `/api/v1`
- **Health Endpoints:**
  - `GET /health` — Returns HTTP `200` with live MongoDB connection state (`connected`, `host`, `name`, `state`)
  - `GET /api/v1/db-status` — Returns database readiness metadata
  - `GET /api/v1` — Base API welcome check
- **Real-Time Messaging (SSE):** `GET /api/v1/communication/stream?token=<jwt>`

---

## 2. Prerequisites: MongoDB Atlas Setup

The backend connects using [src/config/db.js](file:///c:/valli/sms/server/src/config/db.js). In `NODE_ENV=production`, local fallback (`mongodb://127.0.0.1:27017`) is intentionally disabled and `MONGODB_URI` (or `MONGO_URI`) is mandatory.

1. Log in to **MongoDB Atlas** and open (or create) your cluster.
2. Under **Database Access**, create a database user with `readWrite` permissions on the `school_college_sms` database (or `atlasAdmin` if needed) and save the username/password.
3. Under **Network Access** → **IP Access List**, add `0.0.0.0/0` (*Allow Access from Anywhere*) so Render's dynamic outbound IPs can connect reliably. *(If you upgrade to a Render paid tier with static outbound IPs, you may restrict this allowlist to those specific IPs.)*
4. Under **Database** → **Connect** → **Drivers**, copy your SRV connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/school_college_sms?retryWrites=true&w=majority
   ```
   - URL-encode special characters in `<password>` (such as `@`, `:`, `/`, `#`, `%`).
   - Note: `server/src/config/db.js` configures Google/Cloudflare public DNS (`8.8.8.8`, `1.1.1.1`) for Node's SRV lookup and defaults `dbName` to `school_college_sms` unless `MONGODB_DB_NAME` is specified.

---

## 3. Deploy to Render

You can deploy either via the **Render Blueprint** (`render.yaml`) or **Manual Web Service Setup**.

### Option A: Manual Web Service Setup (Recommended for Custom Env Control)

1. Go to the [Render Dashboard](https://dashboard.render.com) → **New +** → **Web Service**.
2. Connect your GitHub repository (`main` branch).
3. Configure the service settings:
   - **Name:** `sms-backend-api` (or your preferred service name)
   - **Region:** Choose the closest region to your MongoDB Atlas cluster and users (e.g., Singapore / Mumbai / Oregon)
   - **Branch:** `main`
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `node src/server.js`
   - **Instance Type:** `Free` (or `Starter` / higher to eliminate cold starts)
4. Expand **Advanced**:
   - **Health Check Path:** `/health`
   - **Auto-Deploy:** `Yes` (rebuilds automatically on pushes to `main`)
5. Add all environment variables from Section 4, then click **Create Web Service**.

### Option B: Blueprint Setup (`render.yaml`)

1. In Render Dashboard → **New +** → **Blueprint**.
2. Select this repository (`main` branch). Render automatically reads [render.yaml](file:///c:/valli/sms/render.yaml):
   ```yaml
   services:
     - type: web
       name: sms-backend-api
       runtime: node
       rootDir: server
       plan: free
       buildCommand: npm install
       startCommand: node src/server.js
       healthCheckPath: /health
   ```
3. Fill in all `sync: false` secrets prompted by Render, and **manually add `JWT_ACCESS_SECRET`** in the service's **Environment** tab right after creation (see the critical note below).

---

## 4. Environment Variables Reference

Configure these under **Render Service → Environment** (matching [server/.env.example](file:///c:/valli/sms/server/.env.example) and runtime checks in [src/config/jwt.js](file:///c:/valli/sms/server/src/config/jwt.js)):

| Variable | Required | Recommended / Example Value | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | **Yes** | `production` | Enables production security checks, enforces JWT secrets, hides error stack traces, and disables local MongoDB fallback. |
| `PORT` | Yes (auto on Render) | `5000` | `server.js` listens on `process.env.PORT \|\| 5000` bound to `0.0.0.0`. |
| `MONGODB_URI` | **Yes** | `mongodb+srv://user:pass@cluster.mongodb.net/school_college_sms?retryWrites=true&w=majority` | Also accepts `MONGO_URI`. |
| `MONGODB_DB_NAME` | Optional | `school_college_sms` | Overrides target Mongoose database name (`dbName`). |
| `JWT_ACCESS_SECRET` | **Yes (Critical)** | *64-char random hex* | **Must be set explicitly.** While `config/jwt.js` falls back to `JWT_SECRET`, `communicationController.js` SSE streaming verifies tokens specifically with `process.env.JWT_ACCESS_SECRET`. |
| `JWT_SECRET` | Optional | *Same value as `JWT_ACCESS_SECRET`* | Useful if deploying directly from `render.yaml` alongside `JWT_ACCESS_SECRET`. |
| `JWT_REFRESH_SECRET` | **Yes** | *Different 64-char random hex* | Required by `config/jwt.js` in production for `/api/v1/auth/refresh-token`. |
| `JWT_ACCESS_EXPIRES_IN` | Optional | `15m` | Short-lived access token lifetime. |
| `JWT_REFRESH_EXPIRES_IN` | Optional | `7d` | Refresh token lifetime. |
| `CLIENT_URL` | **Yes** | `https://your-app.vercel.app` | Primary deployed Vercel frontend origin (without trailing slash). Update this after your Vercel deploy completes. |
| `ALLOW_STAFF_SELF_REGISTER` | Recommended | `false` | When `NODE_ENV=production` and this is `false`, public `/auth/register` allows `STUDENT` and `PARENT` only; staff/principal/admin accounts must be provisioned by an administrator. (`SUPER_ADMIN` can never self-register.) |

### Generate Cryptographic JWT Secrets Locally

Run this twice in your terminal to generate two distinct 64-character secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 5. Initial Database Verification & Institution Setup

1. To verify MongoDB connectivity locally against your Atlas URI before deploying:
   ```bash
   cd server
   npm run check-db
   ```
2. On a fresh database:
   - Institution settings (`institutionName`, `academicYear`, etc.) are automatically initialized on first `GET /api/v1/admin/settings` and customized cleanly through the Web Admin Portal (**Institution Settings**).
   - If you want to initialize the default institution document via CLI once against production Atlas:
     ```bash
     MONGODB_URI="mongodb+srv://..." node server/src/utils/seed.js
     ```
     *(This creates the `Institution` document without dummy student/teacher records.)*
3. **Important Production Provisioning Note:** With `NODE_ENV=production` and `ALLOW_STAFF_SELF_REGISTER=false`, create your first `INSTITUTION_ADMIN` / `SUPER_ADMIN` user directly in MongoDB or temporarily set `ALLOW_STAFF_SELF_REGISTER=true` during initial onboarding (`INSTITUTION_ADMIN`), then switch it back to `false` once Admin accounts are created.

---

## 6. Post-Deployment Verification Checklist

Once Render marks the deploy as **Live**, replace `<render-url>` with your assigned URL (e.g., `https://sms-backend-api.onrender.com`):

1. **Health & DB Check:**
   ```bash
   curl https://<render-url>/health
   ```
   Expected response (`200 OK`):
   ```json
   {
     "success": true,
     "status": "UP",
     "database": {
       "connected": true,
       "type": "MongoDB Atlas",
       "state": "Connected"
     }
   }
   ```
2. **DB Status Endpoint:**
   ```bash
   curl https://<render-url>/api/v1/db-status
   ```
3. **API Root Check:**
   ```bash
   curl https://<render-url>/api/v1
   ```
4. **Render Logs Verification:** Check **Render → Logs** for:
   - `[MongoDB] Connected successfully to host: ...`
   - `[Express] Server active on port ... (0.0.0.0) in production mode`

---

## 7. Render Production Caveats & Troubleshooting

### Render Free Tier Behavior
- **Cold Starts:** Free Web Services spin down after 15 minutes of inactivity. The first request after sleep typically takes **30–60 seconds** while the container boots and connects to MongoDB Atlas.
- **Ephemeral Filesystem:** Render Free instances wipe local disk storage on every deploy or spin-down restart. Any uploaded files written to local disk (via `multer`) will not persist across restarts unless backed by external object storage (e.g., S3 / Cloudinary).
- **SSE Proxy Timeouts:** Real-time chat (`/api/v1/communication/stream`) uses Server-Sent Events; `client/src/pages/communication/MessagesPage.tsx` automatically falls back to silent background sync if the proxy closes idle streams.
- **Request Payload Limit:** JSON and URL-encoded payloads support up to `15mb` in `src/server.js`.

### Common Issues

| Symptom | Cause | Fix |
| --- | --- | --- |
| `CRITICAL: JWT_ACCESS_SECRET (or JWT_SECRET) must be set in production` | Missing secret env var when `NODE_ENV=production` | Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in Render → Environment and redeploy. |
| REST API works, but Messages SSE (`/communication/stream`) returns `401` | `JWT_SECRET` was set instead of `JWT_ACCESS_SECRET` | Add `JWT_ACCESS_SECRET` with the same secret value in Render → Environment. |
| `/health` shows `database.connected: false` | Atlas IP allowlist blocks Render, or invalid `MONGODB_URI` | Allow `0.0.0.0/0` in Atlas Network Access and verify URL-encoded credentials in `MONGODB_URI`. |
| Registration returns `403: Staff and admin accounts must be provisioned...` | Normal production protection (`ALLOW_STAFF_SELF_REGISTER=false`) | Provision staff/admin via Web Admin **Role & User Management**, or temporarily set `ALLOW_STAFF_SELF_REGISTER=true` only during dev/demo setup. |
