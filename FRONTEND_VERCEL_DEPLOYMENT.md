# Frontend Deployment Guide (Vercel — `client/`)

This document explains how to deploy the **Edu Sync AI** Web Frontend (`client/`) on **Vercel** and connect it to the production Node.js/Express API hosted on **Render**.

> **Role Scope Reminder:** The Web version includes **all** portals (`SUPER_ADMIN`, `INSTITUTION_ADMIN`, `PRINCIPAL`, `TEACHER`, `STUDENT`, `PARENT`, `ACCOUNTANT`, `LIBRARIAN`, `HOSTEL_WARDEN`, `TRANSPORT_MANAGER`), whereas `SUPER_ADMIN` and `INSTITUTION_ADMIN`/`ADMIN` are excluded from the mobile app and restricted to the Web UI.

---

## 1. Architecture & Existing Repository Config

- **App Directory:** `client/`
- **Framework:** React `19.2.8` + TypeScript + Vite `8.3.x` + Tailwind CSS v4 + React Router DOM v7 (`BrowserRouter`)
- **HTTP Client:** [src/services/api.ts](file:///c:/valli/sms/client/src/services/api.ts) reads `import.meta.env.VITE_API_BASE_URL` (falling back to `/api/v1` for local Vite dev proxy).
- **Real-Time Messaging (SSE):** [src/pages/communication/MessagesPage.tsx](file:///c:/valli/sms/client/src/pages/communication/MessagesPage.tsx) connects `EventSource` to `${API.defaults.baseURL}/communication/stream`.
- **Pre-Configured Vercel File:** [client/vercel.json](file:///c:/valli/sms/client/vercel.json) is already committed:
  ```json
  {
    "$schema": "https://openapi.vercel.sh/vercel.json",
    "framework": "vite",
    "buildCommand": "npm run build",
    "outputDirectory": "dist",
    "rewrites": [
      {
        "source": "/(.*)",
        "destination": "/index.html"
      }
    ]
  }
  ```

---

## 2. Prerequisites

1. Deploy the backend (`server/`) on Render first following [BACKEND_RENDER_DEPLOYMENT.md](file:///c:/valli/sms/BACKEND_RENDER_DEPLOYMENT.md).
2. Confirm your Render backend URL responds with `"connected": true` at:
   ```text
   https://<your-render-service>.onrender.com/health
   ```

---

## 3. Deploy to Vercel (GitHub Integration)

1. Go to the [Vercel Dashboard](https://vercel.com/dashboard) → **Add New...** → **Project**.
2. Import this GitHub repository.
3. **CRITICAL — Configure Root Directory:**
   - Next to **Root Directory**, click **Edit** and select **`client`**.
   - *(Setting Root Directory to `client` ensures Vercel reads `client/package.json` and applies `client/vercel.json` SPA rewrites automatically.)*
4. Verify **Build and Output Settings** (auto-detected from `client/vercel.json`):
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build` *(executes `tsc -b && vite build`)*
   - **Output Directory:** `dist`
   - **Node.js Version:** `20.x` (or `18.x+`)
5. Expand **Environment Variables** and add `VITE_API_BASE_URL` (see Section 4).
6. Click **Deploy**.

### Optional: Deploy via Vercel CLI

```bash
npm install -g vercel
cd client
vercel --prod
```

When prompted for project settings, confirm root directory `.` (inside `client`), build command `npm run build`, and output directory `dist`.

---

## 4. Environment Variables Reference

Configure this in **Vercel Project → Settings → Environment Variables**:

| Variable | Environments | Required | Exact Format |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Production, Preview | **Yes** | `https://<your-render-service>.onrender.com/api/v1` |

### Critical Formatting Rules
- **Always include `/api/v1` at the end.** Axios sends relative paths such as `/auth/login` and `/students` on top of `baseURL`. Setting only `https://<render>.onrender.com` without `/api/v1` will trigger `404 Resource Not Found` from Express.
- **Do not omit `VITE_API_BASE_URL`.** Without it, [src/services/api.ts](file:///c:/valli/sms/client/src/services/api.ts) defaults to `/api/v1`. In local development [vite.config.ts](file:///c:/valli/sms/client/vite.config.ts) proxies `/api` to `http://127.0.0.1:5000`, whereas on Vercel there is no `/api/v1` backend and SPA rewrites will serve `index.html` instead of JSON.
- **Rebuild after edits:** Vite injects `VITE_*` variables at **build time**, not runtime. Any time you add or change `VITE_API_BASE_URL`, trigger **Deployments → Redeploy** (with build cache unchecked).

---

## 5. Final Step: Sync `CLIENT_URL` on Render

Once Vercel finishes deploying and assigns your URL (e.g., `https://edu-sync-ai.vercel.app` or a custom domain):

1. Open your **Render Web Service → Environment**.
2. Set **`CLIENT_URL`** to your exact Vercel production URL (`https://edu-sync-ai.vercel.app`, no trailing slash).
3. Save changes and allow Render to redeploy/restart.

---

## 6. Local Pre-Deploy Verification

Run these checks inside the repository before pushing or deploying:

```bash
# 1. Lint check (oxlint)
npm --prefix client run lint

# 2. TypeScript check & Vite production bundle
npm --prefix client run build

# 3. Preview production bundle locally
VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1 npm --prefix client run preview
```

---

## 7. Post-Deployment End-to-End Checklist

Open your live Vercel URL and verify:

1. **SPA Deep-Link Refresh:** Navigate to `/login`, `/dashboard`, or `/admin/settings` and press browser **Refresh (F5)**. The page should render cleanly (no Vercel `404`).
2. **Network API Routing:** Open Browser DevTools → **Network**, sign in, and verify requests go to `https://<your-render-service>.onrender.com/api/v1/auth/login` and return JSON `200 OK`.
3. **Token Refresh Flow:** Confirm API calls attach `Authorization: Bearer <token>` and `/auth/refresh-token` works cleanly.
4. **Live Search & Dynamic Settings:** Check navbar global search (`GET /api/v1/admin/search`) and **Admin → Institution Settings** (`/admin/settings`).
5. **Real-Time Messaging (SSE):** Open **Messages** and verify `/api/v1/communication/stream` connects cleanly without `401`.
6. **PDF Generation:** Test downloading an invoice/receipt (`jsPDF`) under **Finance** or **Documents**.

---

## 8. Troubleshooting Guide

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| API requests return HTTP `200` with `<!doctype html>` (app fails to parse data) | `VITE_API_BASE_URL` missing or not rebuilt after adding | Set `VITE_API_BASE_URL=https://<render>.onrender.com/api/v1` in Vercel and **Redeploy**. |
| `404 Resource Not Found - /auth/login` from Render | Missing `/api/v1` suffix in `VITE_API_BASE_URL` | Change `VITE_API_BASE_URL` to end with `/api/v1` and redeploy. |
| Refreshing `/dashboard` or `/hostel/warden` gives Vercel `404 NOT_FOUND` | Vercel **Root Directory** was left at repo root instead of `client` | Set Root Directory to `client` in Vercel Project Settings so `client/vercel.json` is applied. |
| First login hangs for ~45 seconds or times out | Render Free tier cold start | Wait ~30–60s for Render to wake up and retry; consider hitting `/health` first or upgrading Render plan. |
| Messages SSE stream returns `401` in DevTools | `JWT_ACCESS_SECRET` missing in Render env vars | Add `JWT_ACCESS_SECRET` in Render → Environment (matching your signing secret). |
| Vite build logs `(!) Some chunks are larger than 500 kB` | Default single-bundle warning from `vite build` | Normal Vite advisory due to `recharts`/`jspdf`/`html2canvas`; production bundle builds and runs normally. |
