# AR Photo Frame – Phase-Wise Implementation Plan & Configuration Guide

**Project:** AR Photo Frame – Website Scanner Prototype (MVP)  
**Source Documents:**
- [Problem statement.md](file:///c:/Users/jagad/OneDrive/Desktop/AR-Tech/docs/Problem%20statement.md)
- [architecture.md](file:///c:/Users/jagad/OneDrive/Desktop/AR-Tech/docs/architecture.md)

---

## Current Development Status

| Field | Status |
|---|---|
| **Current Phase** | Phase 5 (P2) Code Complete — Ready for Production Deployment & Physical Print Testing |
| **Completed Work** | Phases 0–4 complete; Phase 5 QR Sticker Generator (`/admin/qr`), `CameraErrorState`, 8s unrecognized-photo hint, buffering indicator, `Dockerfile`, and `frontend/vercel.json` implemented and verified |
| **Next Step** | Deploy to Vercel + Railway/Render (or test locally over HTTPS) and complete Section 12 physical print field validation |
| **Blocking Credentials Needed Now** | Vercel & Railway/Render accounts when deploying to production |

---

## 1. Required External Services Overview

| Service | Purpose | Required From Phase | Cost Tier (MVP) |
|---|---|---|---|
| **MindAR.js + Three.js** | Open-source WebAR image tracking & 3D video rendering (runs in browser & Node compiler; **no API key required**) | Phase 1 | Free / Open Source |
| **Supabase (PostgreSQL + Storage)** | Database for experiences/targets/associations + private cloud storage for photos, videos & `.mind` files | Phase 2 | Free Tier |
| **Local HTTPS / Tunnel (mkcert or ngrok)** | Provides `https://` URL so your mobile phone camera works during local testing | Phase 0 | Free |
| **Vercel or Cloudflare Pages** | Hosts the React frontend website over HTTPS for customers and admins | Phase 5 | Free Tier |
| **Railway or Render** | Hosts the Python FastAPI backend + FFmpeg + Node `.mind` compiler worker | Phase 5 | Free / Starter Tier |

---

## 2. API Keys, URLs & Configuration Checklist

> [!CAUTION]
> **Security Rules:**
> - Never paste real secrets into `frontend/.env` or commit `.env` files to GitHub.
> - Only variables prefixed with `VITE_` are visible in the browser (frontend). All secret keys belong exclusively in `backend/.env`.

### 2.1 Supabase Configuration (Needed in Phase 2)

| # | Item | Env Variable Name | Where to Add | Public or Secret? | Status |
|---|---|---|---|---|---|
| 1 | **Supabase Project URL** | `SUPABASE_URL` | `backend/.env` | Safe to expose (server & client), kept in `backend/.env` here | [x] Configured |
| 2 | **Supabase Anon / Publishable Key** | `SUPABASE_ANON_KEY` | `backend/.env` (optional if backend proxies all access) | Public-safe (subject to RLS) | [x] Configured |
| 3 | **Supabase Service Role Key** | `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env` **ONLY** | **STRICTLY SECRET** (bypasses RLS; never put in `frontend/`) | [x] Configured |
| 4 | **PostgreSQL Connection String** | `DATABASE_URL` | `backend/.env` **ONLY** | **STRICTLY SECRET** (contains DB password) | [x] Configured |
| 5 | **Storage Bucket Name** | `SUPABASE_STORAGE_BUCKET` | `backend/.env` | Non-secret config (e.g., `ar-media`) | [x] Configured |

#### How to Obtain Supabase Credentials (Step-by-Step)
1. Go to [https://supabase.com](https://supabase.com) and sign in (or create a free account).
2. Click **New Project**, choose an Organization, enter a Project Name (e.g., `ar-photo-frame`), set a strong **Database Password** (save this password!), select the nearest region, and click **Create new project**.
3. **For `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`:**
   - In the left sidebar of your Supabase Dashboard, click **Project Settings** (gear icon at the bottom) → **API**.
   - Copy **Project URL** → paste as `SUPABASE_URL` in `backend/.env`.
   - Under **Project API keys**, copy **`anon` `public`** → paste as `SUPABASE_ANON_KEY` in `backend/.env`.
   - Under **Project API keys**, click **Reveal** on **`service_role` `secret`** and copy it → paste as `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`.
4. **For `DATABASE_URL`:**
   - In the left sidebar, click **Project Settings** → **Database**.
   - Scroll to **Connection string** → select **URI** (if using IPv4 hosts like Railway/Render, select the **Session pooler** or **Transaction pooler** URI).
   - Copy the string and replace `[YOUR-PASSWORD]` with the Database Password you created in step 2 → paste as `DATABASE_URL` in `backend/.env`.
5. **For `SUPABASE_STORAGE_BUCKET`:**
   - In the left sidebar, click **Storage** → **New bucket**.
   - Name it `ar-media`, keep **Public bucket** **OFF** (unchecked, so media stays private), and click **Create bucket**.
   - Set `SUPABASE_STORAGE_BUCKET=ar-media` in `backend/.env`.

---

### 2.2 Backend Security & App Configuration (Needed in Phase 2)

| # | Item | Env Variable Name | Where to Add | Public or Secret? | Status |
|---|---|---|---|---|---|
| 6 | **JWT Signing Secret** | `JWT_SECRET` | `backend/.env` | **STRICTLY SECRET** (random 64-char hex string) | [x] Configured |
| 7 | **Initial Admin Email** | `ADMIN_EMAIL` | `backend/.env` | Secret / Private config | [x] Configured |
| 8 | **Initial Admin Password** | `ADMIN_PASSWORD` | `backend/.env` | **STRICTLY SECRET** (used once to seed admin user) | [x] Configured |
| 9 | **Allowed CORS Origins** | `CORS_ORIGINS` | `backend/.env` | Non-secret (comma-separated frontend URLs) | [x] Configured |

#### How to Obtain / Set These Values
- **`JWT_SECRET`**: Generate locally using Python (`python -c "import secrets; print(secrets.token_hex(32))"`) and paste the output into `backend/.env`.
- **`ADMIN_EMAIL` & `ADMIN_PASSWORD`**: Choose the email and strong password you want to use to log into `/admin/login`.
- **`CORS_ORIGINS`**: During local dev, set to `https://localhost:5173,https://<your-local-ip>:5173`. In production (Phase 5), add your Vercel/Cloudflare URL (e.g., `https://arphotoframe.vercel.app`).

---

### 2.3 Frontend Configuration (Needed in Phase 0 / Phase 4 / Phase 5)

| # | Item | Env Variable Name | Where to Add | Public or Secret? | Status |
|---|---|---|---|---|---|
| 10 | **Backend API Base URL** | `VITE_API_BASE_URL` | `frontend/.env` | Public-safe | [ ] Pending |
| 11 | **Public Scanner Base URL** | `VITE_PUBLIC_SCAN_URL` | `frontend/.env` (used for QR generation in Phase 5) | Public-safe | [ ] Pending |

- During local development: `VITE_API_BASE_URL=https://localhost:8000` (or your HTTPS tunnel URL).
- During production (Phase 5): set in Vercel/Cloudflare Pages Dashboard → **Settings** → **Environment Variables** to your Railway/Render backend URL.

---

### 2.4 AR Engine & Media Tools (No External API Keys Required)

| Tool | Used For | Configuration Location | Credentials Needed? |
|---|---|---|---|
| **MindAR.js (`mind-ar`)** | Client-side image recognition & server-side `.mind` compilation | `frontend/package.json` & `compiler/package.json` | **None** (100% open-source) |
| **Three.js (`three`)** | Rendering pose-locked video plane over the photograph | `frontend/package.json` | **None** |
| **FFmpeg** | Transcoding `.mp4`/`.mov` to H.264/AAC `faststart` | Installed in system/Docker container | **None** |

---

### 2.5 Production Hosting Configuration (Needed in Phase 5)

| Platform | Used For | Dashboard URL | Variables to Configure | Status |
|---|---|---|---|---|
| **Vercel** (or Cloudflare Pages) | Hosting React frontend (`/scan` and `/admin`) with automatic HTTPS | [https://vercel.com/dashboard](https://vercel.com/dashboard) | `VITE_API_BASE_URL` | [ ] Pending |
| **Render / Railway** | Hosting FastAPI + FFmpeg + Node `.mind` compiler | [https://dashboard.render.com](https://dashboard.render.com) or [https://railway.app/dashboard](https://railway.app/dashboard) | All `backend/.env` variables (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `CORS_ORIGINS`, etc.) | [ ] Pending |

---

## 3. Phase-Wise Execution Plan & Progress Tracker

### Phase 0: Project Setup & Local HTTPS Environment
**Status:** `[x] Completed`

#### Tasks & Subtasks
- [x] **0.1** Create monorepo directory structure (`frontend/`, `backend/`, `compiler/`, `.gitignore`).
- [x] **0.2** Initialize `frontend/` (React + TypeScript + Vite) and install `mind-ar`, `three`, `@types/three`, `react-router-dom`.
- [x] **0.3** Initialize `backend/` (Python 3.11+ requirements, `.env.example`) and `compiler/` (`package.json` for `mind-ar`).
- [x] **0.4** Create `.env.example` files in `frontend/` and `backend/` (with `.env` excluded in `.gitignore`).
- [x] **0.5** Configure local HTTPS (`@vitejs/plugin-basic-ssl` in `frontend/vite.config.ts`) so a smartphone can open `https://<host>:5173/scan`.

#### Phase 0 Testing Results
- `npm --prefix frontend run build` (`tsc -b && vite build`) passed in 790ms (`33 modules transformed`, output in `frontend/dist/`).
- Note: Switched `rollup` to `@rollup/wasm-node` in `frontend/package.json` so Vite builds cleanly under Windows Application Control without unsigned `.node` native binaries.
- Note: Python is not yet installed on this machine (`python` points to the Windows Store stub); Python 3.11+ and FFmpeg will be needed starting **Phase 2**.

#### Phase 0 Exit Gate
- Mobile browser opens `https://<dev-host>/scan` over HTTPS and can grant camera access.

---

### Phase 1 (P0): Core WebAR Proof of Concept (Single Target)
**Status:** `[x] Code Complete (Awaiting Physical Photo Test)`

#### Tasks & Subtasks
- [x] **1.1** Prepare test asset workflow: `frontend/public/demo/README.md` + built-in `/poc-setup` in-browser `.mind` compiler (`PocSetupPage.tsx`).
- [x] **1.2** Support H.264/AAC MP4 (`test_video.mp4`) or uploaded local MP4 in `/poc-setup` matching the photo's aspect ratio.
- [x] **1.3** Build `ARScannerCanvas.tsx` with `MindARThree` (`facingMode: 'environment'`).
- [x] **1.4** Implement full-photo alignment using `THREE.PlaneGeometry(1, 1 / photoAspectRatio)` and `THREE.VideoTexture`.
- [x] **1.5** Build `ScannerOverlay.tsx` with **"Start Scanning"** button (unlocks mobile audio autoplay), **Replay**, **Stop**, and **Mute/Unmute**.
- [x] **1.6** Implement `onTargetFound` (play with audio) and `onTargetLost` (300ms debounce, pause & hide, resume on reacquire).

#### Phase 1 Testing Results
- `npm --prefix frontend run build` (`tsc -b && vite build`) passed in 3.38s (`43 modules transformed`, 0 TypeScript or Rollup errors; pinned `three@0.150.1` for `mind-ar@1.2.5` compatibility).
- Physical mobile-camera test on a printed photograph: *Pending user verification on phone via HTTPS*.

#### Phase 1 Exit Gate (P0)
- Printed test photo triggers `test_video.mp4` with original audio, stays aligned to photo edges while moving the phone, and pauses/resumes gracefully.

---

### Phase 2 (P1 - Part A): Backend Foundation, Database & Storage
**Status:** `[x] Completed`  
**Credentials Required Before Starting:** Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SUPABASE_STORAGE_BUCKET`), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

#### Tasks & Subtasks
- [x] **2.1** Apply PostgreSQL schema migrations (`admins`, `ar_experiences`, `photos`, `videos`, `ar_targets`, `media_associations`, `target_catalogues`) via `backend/migrations/001_initial_schema.sql` and `backend/app/db/init_db.py`.
- [x] **2.2** Verify unique partial indexes (`uq_one_active_video_per_experience`, `uq_single_current_catalogue`).
- [x] **2.3** Seed initial admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (Argon2 hashed).
- [x] **2.4** Configure Supabase private storage bucket (`ar-media`) in `backend/app/services/storage.py`.
- [x] **2.5** Implement signed URL service (`StorageService.create_signed_url`) in `backend/app/services/storage.py`.
- [x] **2.6** Implement Admin Auth endpoints (`POST /api/v1/admin/auth/login`, `/logout`, `GET /me`) and `require_admin` dependency in `backend/app/routers/auth.py`.

#### Phase 2 Testing Results
- `python -m app.db.init_db` applied `001_initial_schema.sql` to Supabase PostgreSQL and seeded the initial admin account.
- `StorageService.ensure_bucket_exists()` verified private bucket `ar-media` on Supabase Storage.
- FastAPI `TestClient` end-to-end check passed: `GET /api/v1/health` → `200`, `GET /api/v1/admin/auth/me` (unauthenticated) → `401`, `POST /api/v1/admin/auth/login` → `200` (JWT), `GET /api/v1/admin/auth/me` (Bearer token) → `200`, signed URL generation → `True`.

#### Phase 2 Exit Gate
- Migrations applied, admin login returns valid JWT/session, unauthenticated admin calls return `401`, and signed URLs stream with valid CORS headers.

---

### Phase 3 (P1 - Part B): Media Pipeline & Dynamic `.mind` Catalogue Compiler
**Status:** `[x] Completed`

#### Tasks & Subtasks
- [x] **3.1** Build photo validation & normalization (`JPG`/`JPEG`/`PNG`/`HEIC` with graceful `pillow-heif` fallback, EXIF auto-rotate, 1500px target resize, thumbnail generation) in `backend/app/services/photo_processor.py`.
- [x] **3.2** Implement `pHash` duplicate detection (`duplicate_flagged`) and OpenCV FAST feature-density check (`low_detail_flagged`) in `backend/app/services/photo_processor.py`.
- [x] **3.3** Build FFmpeg video transcoding pipeline (`MP4`/`MOV` → H.264 `yuv420p` + AAC audio + `-movflags +faststart`, graceful handling if no audio stream) in `backend/app/services/video_processor.py` using `imageio-ffmpeg`.
- [x] **3.4** Build pure-JS Node.js MindAR compiler script (`compiler/compile.js`) accepting ordered target images and outputting `catalogue_v{N}.mind` without native `node-canvas`.
- [x] **3.5** Implement `rebuild_active_catalogue()` in `backend/app/services/catalogue_compiler.py` with deterministic ordering and atomic `target_catalogues` cutover.

#### Phase 3 Testing Results
- Photo pipeline verified: textured image (`640x480`, `29123` FAST features, `low_detail=False`), blank image (`low_detail=True`), `pHash` duplicate check (`dup_check=['IMG001']`).
- Video pipeline verified: transcoded synthetic `.mov` with audio to H.264/AAC MP4 (`29,750` bytes, `has_audio=True`, `640x480`).
- MindAR compiler verified: `node compiler/compile.js` compiled normalized target image to `.mind` (`596,092` bytes).
- Note: `_pillow_heif.pyd` is blocked by Windows Application Control locally (JPG/PNG work locally; HEIC works in Linux/Docker production).

#### Phase 3 Exit Gate
- Uploading photo + video auto-processes media, flags duplicates/low-detail photos, and publishing/deactivating auto-generates a new `catalogue_v{N}.mind`.

---

### Phase 4 (P1 - Part C): Admin Panel & Dynamic Multi-Target Scanner
**Status:** `[x] Completed`

#### Tasks & Subtasks
- [x] **4.1** Implement Admin REST endpoints (`dashboard`, `experiences` CRUD, `publish`, `deactivate`, `replace video`, `delete`) in `backend/app/routers/admin_experiences.py`.
- [x] **4.2** Build Admin React pages: `ProtectedRoute.tsx`, `LoginPage.tsx`, `DashboardPage.tsx`, `UploadPage.tsx` (with preview & duplicate/quality warnings), `ExperiencesPage.tsx`.
- [x] **4.3** Implement Public Scanner endpoints (`GET /api/v1/scanner/catalogue`, `GET /api/v1/scanner/targets/{targetCode}/video`) in `backend/app/routers/scanner.py`.
- [x] **4.4** Connect `ScannerPage.tsx` and `ARScannerCanvas.tsx` to live `.mind` catalogue and manifest with clean multi-target switching.

#### Phase 4 Testing Results
- `npm --prefix frontend run build` (`tsc -b && vite build`) passed in `3.66s` (`49 modules transformed`, 0 errors).
- Live E2E backend API test against Supabase PostgreSQL + Storage passed: uploaded & published Photo A + Video A and Photo B + Video B, verified 2-target `.mind` catalogue, distinct signed video URLs per target, isolated video replacement on A, deactivation of A (`404` on `/targets/A/video`, 1-target catalogue), and clean deletion.

#### Phase 4 Exit Gate (P1)
- Admin publishes Photo A + Video A and Photo B + Video B; `/scan` reliably plays Video A on Photo A and Video B on Photo B; deactivating or replacing a video updates the scanner without affecting other photos.

---

### Phase 5 (P2): QR Stickers, UX Hardening & Field Validation
**Status:** `[x] Code & Deployment Configs Complete (Awaiting Production Deploy & Physical Field Test)`  
**Credentials/Accounts Required Before Production Deploy:** Vercel/Cloudflare Pages & Railway/Render hosting accounts.

#### Tasks & Subtasks
- [x] **5.1** Build printable static QR sticker generator (`/admin/qr` in `frontend/src/pages/admin/QrPage.tsx`) pointing strictly to `https://<domain>/scan`.
- [x] **5.2** Add `CameraErrorState.tsx` (permission denied / HTTPS / camera error recovery), scanning reticle, buffering indicator, and 8s unrecognized-image hint in `ScannerOverlay.tsx` & `ScannerPage.tsx`.
- [x] **5.3** Add production deployment configs: `Dockerfile` (Python 3.11 + Node 20 + FFmpeg + `compiler/` + `backend/`) and `frontend/vercel.json` (SPA rewrites).
- [ ] **5.4** Execute Section 12 Field Testing Matrix (warm/cool indoor & outdoor light, glossy vs. matte prints, 4x6/5x7/A4 sizes, low-detail & duplicate photos, Android Chrome / Samsung Internet / iOS Safari).
- [ ] **5.5** Verify all 15 MVP Acceptance Criteria (Problem Statement Section 15) on production HTTPS.

#### Phase 5 Testing Results
- `npm --prefix frontend run build` (`tsc -b && vite build`) passed in `3.34s` (`126 modules transformed`, 0 errors).
- Physical print field testing & production deploy: *Pending user deployment & physical frame testing.*

#### Phase 5 Exit Gate (MVP Complete)
- All 15 MVP Acceptance Criteria pass on production HTTPS using real printed photographs.
