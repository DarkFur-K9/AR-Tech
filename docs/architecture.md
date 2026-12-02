# AR Photo Frame – System Architecture (`architecture.md`)

**Project:** AR Photo Frame – Website Scanner Prototype (MVP)  
**Source Specification:** [Problem statement.md](file:///c:/Users/jagad/OneDrive/Desktop/AR-Tech/Problem%20statement.md)  
**Target Stage:** Business Model Validation & Technical MVP  

---

## 1. Architectural Goals & Design Principles

This architecture is designed to deliver a reliable, zero-install, browser-based Augmented Reality (WebAR) photo scanner that recognises multiple physical printed photographs and plays their individually associated videos aligned to the photograph's boundaries with original audio.

### Core Principles
1. **Strict Separation of QR & Recognition:** QR stickers on the back of frames are static entry-point redirects (`/scan`) only. Visual identification of the photograph and selection of its video are handled exclusively by the AR image-recognition engine.
2. **Zero-Intervention Target Publishing:** Uploading and publishing a new photo-video pair in the Admin Panel automatically compiles and updates the active AR target catalogue without developer intervention.
3. **Full-Photo Boundary Alignment:** Videos are rendered as 3D textured planes locked to the physical target's exact aspect ratio and pose, pausing/hiding gracefully on tracking loss.
4. **Mobile Browser First (HTTPS & Autoplay Compliance):** Designed around mobile `getUserMedia` constraints, WebGL performance, CORS requirements for `VideoTexture`, and user-gesture audio unlocking.
5. **Privacy & Controlled Media Access:** Raw and unpublished media remain in private object storage; public scanner clients only access active experiences via controlled/signed URLs.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Customer["Customer Mobile Browser (HTTPS)"]
        QR["QR Sticker Scan -> /scan"]
        ScanUI["React Scanner UI\n(Start Scanning / Audio Unlock / Controls)"]
        MindAR["MindAR.js Image Tracker\n(WASM / WebGL)"]
        ThreeJS["Three.js Renderer\n(Pose-Locked Video Plane)"]
        HTML5Vid["HTML5 Video Element\n(VideoTexture + Original Audio)"]
        QR --> ScanUI
        ScanUI --> MindAR
        MindAR -->|"Target ID + Pose Matrix"| ThreeJS
        HTML5Vid -->|"Texture Stream"| ThreeJS
    end

    subgraph Admin["Admin Browser (HTTPS)"]
        AdminUI["React Admin Panel\n(Login, Dashboard, Upload, Manage)"]
    end

    subgraph Backend["Backend Services (Python FastAPI)"]
        API["FastAPI REST API\n(Auth, Admin CRUD, Scanner API)"]
        Worker["Background Media & AR Worker\n(FFmpeg + ImageMagick/Pillow + MindAR Compiler)"]
        DupCheck["Duplicate & Quality Detector\n(pHash + Feature Density Check)"]
        API --> Worker
        API --> DupCheck
    end

    subgraph Data["Data & Storage Layer (Supabase / PostgreSQL + Object Storage)"]
        DB[("PostgreSQL\n(admins, ar_experiences, photos,\nvideos, ar_targets, media_associations,\ntarget_catalogues)")]
        Storage[("Private Object Storage\n(raw-media, processed-videos,\ntarget-images, compiled .mind catalogues)")]
    end

    ScanUI -->|"1. Fetch active catalogue & manifest"| API
    ScanUI -->|"2. Stream active video (Range + CORS)"| Storage
    AdminUI -->|"JWT Auth + Upload / Publish / Manage"| API
    API <--> DB
    Worker <--> Storage
    Worker -->|"Atomic catalogue version update"| DB
```

---

## 3. Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend Framework** | React (Vite + TypeScript) | Fast SPA bundling, clean separation between `/scan` and `/admin/*` routes. |
| **AR Tracking Engine** | MindAR.js (`mind-ar`) | Lightweight, open-source browser WebAR image tracking with `.mind` precompiled feature descriptors. |
| **3D Rendering** | Three.js (`three`) | Renders `THREE.VideoTexture` on a `PlaneGeometry` matched to the photo's aspect ratio and MindAR anchor matrix. |
| **Video Playback** | HTML5 `<video>` | Native mobile hardware-accelerated decoding, audio preservation, and `Range` request streaming. |
| **Backend API** | Python FastAPI | Async I/O, Pydantic validation, clean OpenAPI docs, easy integration with Python image/CV libraries. |
| **Media Processing** | FFmpeg + Pillow (`pillow-heif`) + `imagehash` / OpenCV | Normalizes HEIC/EXIF orientation, transcodes MOV/MP4 to H.264/AAC (`faststart`), checks feature quality & duplicates. |
| **AR Target Compiler** | Node.js MindAR Compiler Worker | Invokes MindAR's `OfflineCompiler` / `Compiler` deterministically on the server to build `.mind` catalogues. |
| **Database** | PostgreSQL (Supabase) | Relational integrity for photo-video associations, target IDs, and atomic catalogue versioning. |
| **Object Storage** | Supabase Storage (or S3-compatible) | Private buckets with signed URLs and proper CORS headers for WebGL `VideoTexture`. |

---

## 4. Core Component Design

### 4.1 Dynamic AR Target Catalogue & Compilation Pipeline

MindAR.js recognises images using a compiled binary `.mind` file containing multi-scale image feature descriptors. Each image in a `.mind` file is identified by a zero-based integer `targetIndex` (`0, 1, 2, ...`).

#### Compilation Strategy (Server-Side Catalogue Recompilation)
1. **Trigger:** Whenever an admin **publishes**, **activates**, **deactivates**, or **deletes** an AR experience, FastAPI enqueues a `rebuild_active_catalogue` background job.
2. **Deterministic Ordering:** The worker queries all `ar_experiences` where `status = 'active'`, ordered deterministically by `ar_targets.created_at ASC, ar_targets.id ASC`.
3. **Compilation:**
   - The worker downloads the normalized reference images for active targets.
   - A headless Node.js subprocess/worker running MindAR's compiler compiles the ordered image list into a single binary: `catalogue_v{N}.mind`.
   - Simultaneously, the worker generates a JSON manifest (`manifest_v{N}.json`) mapping each `targetIndex` to its `target_id` (e.g., `IMG001`), `experience_id`, `photo_aspect_ratio`, and `video_id`.
4. **Atomic Cutover:**
   - Upload `catalogue_v{N}.mind` to object storage.
   - Insert a new row in `target_catalogues` (`version = N`, `is_current = true`) and mark previous versions `is_current = false` inside a single DB transaction.
   - Cache-busted URLs (`?v={N}`) guarantee mobile browsers immediately pick up newly published targets without stale `targetIndex` mismatches.

```mermaid
sequenceDiagram
    participant Admin
    participant API as FastAPI Backend
    participant Worker as Media & MindAR Worker
    participant Storage as Object Storage
    participant DB as PostgreSQL

    Admin->>API: POST /admin/experiences/{id}/publish
    API->>DB: Set experience status = 'active'
    API->>Worker: Enqueue rebuild_active_catalogue
    API-->>Admin: 202 Accepted (Publishing in progress)
    Worker->>DB: Fetch all active targets (ordered)
    Worker->>Storage: Download normalized target images
    Worker->>Worker: Compile targets -> catalogue_v{N}.mind
    Worker->>Storage: Upload catalogue_v{N}.mind
    Worker->>DB: Transaction: insert target_catalogues(v{N}, current=true)
```

> **MVP Scalability Note:** A single `.mind` file works reliably for an MVP catalogue (e.g., 5–30 photographs). Beyond ~30–50 targets, `.mind` download size and per-frame descriptor matching latency increase; at that stage, the architecture can partition targets into regional/category `.mind` shards or add a lightweight server-side visual pre-filter.

---

### 4.2 Customer Scanner & AR Rendering Engine (`/scan`)

#### Lifecycle & State Machine
```mermaid
stateDiagram-v2
    [*] --> IDLE: Page loaded via QR or URL
    IDLE --> INITIALIZING: User taps "Start Scanning" (unlocks audio + camera)
    INITIALIZING --> SCANNING: Camera stream + .mind catalogue ready
    SCANNING --> TARGET_FOUND: MindAR emits onTargetFound(targetIndex)
    TARGET_FOUND --> PLAYING: Video buffered & playing with audio
    PLAYING --> TRACKING_LOST: MindAR emits onTargetLost (debounce ~300ms)
    TRACKING_LOST --> PLAYING: Target reacquired
    TRACKING_LOST --> SCANNING: Lost > 2s (pause video, reset)
    PLAYING --> TARGET_FOUND: Different targetIndex detected (switch video)
```

#### Key Implementation Details
1. **Audio Autoplay Unlock:**
   - Mobile browsers (iOS Safari, Android Chrome) block unmuted video playback without a direct user gesture.
   - Tapping **"Start Scanning"** synchronously triggers `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` and primes a reusable HTML5 `<video>` element (`video.muted = false`, `video.playsInline = true`).
2. **Full-Photo Aspect Ratio Alignment:**
   - MindAR normalizes the target image width to `1.0` unit in Three.js world space, with height equal to `1.0 / photoAspectRatio` (where `photoAspectRatio = photoWidth / photoHeight`).
   - The video surface is constructed as `new THREE.PlaneGeometry(1, 1 / photoAspectRatio)`.
   - **Aspect Ratio Mismatch Prevention:** During backend video transcoding (or via UV scaling in Three.js), the video is center-cropped/fitted to match the uploaded photograph's aspect ratio so the video covers 100% of the photograph without stretching or spilling outside the frame boundaries.
3. **Target Switching & Isolation:**
   - Each `targetIndex` maps to a unique `target_id` (`IMG001`, `IMG002`, ...) and its single associated active video.
   - When `onTargetFound(newIndex)` fires while another video is active, the scanner immediately pauses the previous `<video>`, clears/swaps the `VideoTexture`, loads the signed URL for `newIndex`, and begins playback. Two videos can never play simultaneously.
4. **Graceful Tracking Loss & Unrecognized State:**
   - `onTargetLost` uses a short debounce (~250–300ms) to avoid flicker during minor hand jitter; if loss persists, the video pauses and the 3D plane hides.
   - If the user scans for >8 seconds without a match, a non-intrusive UI hint is shown (e.g., *"Hold steady, avoid glare, and ensure the full photo is visible"*).
5. **CORS for WebGL `VideoTexture`:**
   - `THREE.VideoTexture` requires `<video crossorigin="anonymous">` and matching `Access-Control-Allow-Origin` headers on the video storage/proxy response; otherwise WebGL throws a tainted-canvas security error.

---

### 4.3 Media Validation, Preprocessing & Duplicate Detection

#### Photograph Pipeline
1. **Accepted Formats:** `JPG`, `JPEG`, `PNG`, `HEIC`.
2. **Normalization:**
   - Convert `HEIC` to `JPEG`/`PNG` via `pillow-heif`.
   - Apply EXIF orientation (`ImageOps.exif_transpose`) so the stored pixel orientation matches the physical printed photo.
   - Retain the **original** file in `raw-photos/` and save a normalized target image (e.g., max dimension 1500px for fast MindAR compilation) in `target-images/` plus a thumbnail in `thumbnails/`.
3. **Quality & Duplicate Checks (Requirement 12.6 & 12.7):**
   - **Feature Density Check:** Run OpenCV FAST/ORB keypoint detection (or Laplacian variance) on the normalized photo. If feature count is below threshold (low-detail/blurry photo), return a warning to the admin before publishing.
   - **Duplicate Detection:** Compute a perceptual hash (`pHash` / `dHash`) and compare Hamming distance against existing registered photos. If a near-duplicate is detected, flag `duplicate_warning = true` and surface the conflicting `target_id` to the admin for review.

#### Video Pipeline
1. **Accepted Formats:** `MP4`, `MOV`.
2. **Transcoding (FFmpeg):**
   - Transcode to browser-universal **H.264 (`libx264`, `yuv420p`, Baseline/Main profile)** + **AAC audio** (`-c:a aac -b:a 128k`) with `-movflags +faststart` for immediate progressive streaming.
   - Preserve original audio track (if the source has no audio stream, handle gracefully without failing FFmpeg).
   - Retain original video in `raw-videos/` and store transcoded playback file in `processed-videos/`.

---

## 5. Database Schema (PostgreSQL / Supabase)

The schema implements all 6 core tables from the specification plus `target_catalogues` for atomic `.mind` versioning.

```sql
-- 1. Administrators
CREATE TABLE admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ
);

-- 2. AR Experiences (Top-level logical entity)
CREATE TABLE ar_experiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    reference_code TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'active', 'inactive', 'failed')),
    duplicate_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    low_detail_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    error_message TEXT,
    created_by UUID REFERENCES admins(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Uploaded Photographs
CREATE TABLE photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    raw_storage_path TEXT NOT NULL,
    processed_storage_path TEXT,
    thumbnail_path TEXT,
    width_px INT,
    height_px INT,
    aspect_ratio NUMERIC(10, 6), -- width / height
    phash TEXT,                  -- Perceptual hash for duplicate detection
    feature_score INT,           -- Keypoint density score
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Uploaded Videos
CREATE TABLE videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    raw_storage_path TEXT NOT NULL,
    processed_storage_path TEXT,
    duration_sec NUMERIC(10, 2),
    width_px INT,
    height_px INT,
    has_audio BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AR Image Recognition Targets
CREATE TABLE ar_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_code TEXT UNIQUE NOT NULL, -- Human-readable e.g. IMG001, IMG002
    experience_id UUID UNIQUE NOT NULL REFERENCES ar_experiences(id) ON DELETE CASCADE,
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE RESTRICT,
    is_compiled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Photo-to-Video Associations (Enforces 1 active video per photo/experience in MVP)
CREATE TABLE media_associations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experience_id UUID NOT NULL REFERENCES ar_experiences(id) ON DELETE CASCADE,
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES videos(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_one_active_video_per_experience
    ON media_associations (experience_id) WHERE is_active = TRUE;

-- 7. Compiled MindAR Target Catalogues (Atomic Versioning)
CREATE TABLE target_catalogues (
    version BIGSERIAL PRIMARY KEY,
    mind_file_path TEXT NOT NULL,
    manifest_json JSONB NOT NULL, -- [{target_index, target_code, experience_id, aspect_ratio}]
    target_count INT NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_single_current_catalogue
    ON target_catalogues (is_current) WHERE is_current = TRUE;
```

---

## 6. Storage & Security Architecture

### Object Storage Layout (Private Buckets)
- `raw-photos/` — Original uploaded customer/admin photos (private, admin-only).
- `target-images/` — EXIF-corrected, resized reference images for MindAR compilation (private, worker-only).
- `raw-videos/` — Original uploaded `.mp4`/`.mov` files (private, admin-only).
- `processed-videos/` — H.264/AAC `faststart` videos served to active scanner sessions via short-lived signed URLs.
- `thumbnails/` — Preview thumbnails for the Admin Dashboard.
- `catalogues/` — Versioned `catalogue_v{N}.mind` files served to the scanner.

### Security Controls
- **Admin Authentication:** Email + password verified against Argon2/bcrypt hashes; issues short-lived JWT access tokens (HTTP-only `Secure`, `SameSite=Lax` cookies or `Authorization: Bearer`). All `/api/v1/admin/*` routes require valid admin auth.
- **Controlled Media Access:** The public scanner never receives direct bucket listing access. The backend issues time-limited signed URLs (e.g., 15-minute TTL) only for `status = 'active'` experiences.
- **HTTPS Everywhere:** Mandatory for mobile `getUserMedia` camera access and secure admin cookies.
- **Upload Validation:** Strict MIME-type + magic-byte verification, file size limits (e.g., 20 MB photo, 200 MB video), and sanitized filenames.

---

## 7. API Specification

### 7.1 Public Scanner Endpoints (No Auth Required)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/scanner/catalogue` | Returns current `version`, signed URL for `catalogue_v{N}.mind`, and `targets` array (`[{ targetIndex, targetCode, aspectRatio }]`). |
| `GET` | `/api/v1/scanner/targets/{targetCode}/video` | Verifies the experience is `active` and returns a short-lived signed URL for the associated processed video + metadata. |

### 7.2 Admin Endpoints (JWT Protected)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/admin/auth/login` | Authenticates admin and sets session/JWT. |
| `POST` | `/api/v1/admin/auth/logout` | Clears admin session. |
| `GET` | `/api/v1/admin/dashboard` | Returns counts: total photos, active experiences, inactive experiences, recent warnings. |
| `GET` | `/api/v1/admin/experiences` | Lists all experiences with thumbnails, `target_code`, status, and flags. |
| `POST` | `/api/v1/admin/experiences` | Multipart upload (or presigned upload flow) for `name`, `photo`, and `video`. Triggers preprocessing + duplicate/quality checks. |
| `GET` | `/api/v1/admin/experiences/{id}` | Returns full preview details (signed photo & video preview URLs, quality/duplicate flags). |
| `POST` | `/api/v1/admin/experiences/{id}/publish` | Marks experience `active` and triggers `.mind` catalogue recompilation. |
| `POST` | `/api/v1/admin/experiences/{id}/deactivate` | Marks experience `inactive` and triggers `.mind` catalogue recompilation. |
| `PUT` | `/api/v1/admin/experiences/{id}/video` | Replaces the associated video (sets new `media_associations` row active, deactivates old one) without affecting other photos. |
| `DELETE` | `/api/v1/admin/experiences/{id}` | Deletes experience, removes from active catalogue, and triggers recompilation. |

---

## 8. Frontend Route & Component Structure (React)

```text
src/
├── pages/
│   ├── HomePage.tsx              # Simple landing / redirect to /scan
│   ├── ScannerPage.tsx           # Customer AR experience (QR target: /scan)
│   └── admin/
│       ├── LoginPage.tsx         # Admin authentication
│       ├── DashboardPage.tsx     # Summary counts + quick "Add New AR Photo"
│       ├── UploadPage.tsx        # Photo/video upload, quality/duplicate warnings, preview, publish
│       └── ExperiencesPage.tsx   # List, preview, activate/deactivate, replace video, delete
├── components/
│   ├── ar/
│   │   ├── ARScannerCanvas.tsx   # MindARThree lifecycle + Three.js VideoTexture plane
│   │   ├── ScannerOverlay.tsx    # Start Scanning button, reticle, hints, Replay/Stop/Mute
│   │   └── CameraErrorState.tsx  # Permission denied / unsupported browser fallback
│   └── admin/
│       ├── ProtectedRoute.tsx
│       └── ExperienceCard.tsx
└── services/
    ├── apiClient.ts
    └── scannerService.ts
```

---

## 9. Deployment & Hosting Architecture (MVP)

| Component | Recommended MVP Hosting | Notes |
|---|---|---|
| **React Frontend** | Vercel or Cloudflare Pages | Automatic HTTPS, global CDN, SPA rewrite rules for `/scan` and `/admin/*`. |
| **FastAPI + Worker + Node Compiler** | Railway, Render, or Fly.io (Docker container) | Single Docker image containing Python 3.11, `ffmpeg`, `libheif`, and Node.js 20 (`mind-ar` compiler) keeps MVP deployment simple. |
| **Database & Storage** | Supabase (PostgreSQL + Storage) | Managed Postgres, private buckets, signed URLs, and CORS configuration out of the box. |

---

## 10. Phased Implementation Plan (Aligned to P0 / P1 / P2)

### Phase 1 — P0: Core AR Proof of Concept
- Set up React + Vite + HTTPS local dev (e.g., `mkcert` or Vite HTTPS plugin for mobile testing on LAN).
- Compile 1 static test photograph into a `.mind` file.
- Implement `ARScannerCanvas` with MindAR + Three.js `VideoTexture` matching the photo's exact aspect ratio.
- Implement "Start Scanning" audio unlock, tracking-loss pause/resume, and full-photo alignment.
- **Gate:** Verify on Android Chrome & iOS Safari with a real printed photograph.

### Phase 2 — P1: Multi-Target Engine, Backend & Admin Panel
- Provision PostgreSQL + Object Storage (Supabase).
- Build FastAPI backend: Admin JWT auth, media upload, FFmpeg video transcoding, Pillow/HEIC photo normalization, pHash duplicate check, and MindAR `.mind` catalogue recompilation worker.
- Build Admin Panel screens: Login, Dashboard, Upload & Preview, Experience Management (activate/deactivate/replace video/delete).
- Connect `ScannerPage` dynamically to `/api/v1/scanner/catalogue` and `/api/v1/scanner/targets/{targetCode}/video`.
- **Gate:** Upload Photograph A + Video A and Photograph B + Video B, publish both, and verify scanning A plays A and scanning B plays B.

### Phase 3 — P2: QR Integration, Hardening & Field Testing
- Generate generic QR stickers pointing to `https://<domain>/scan`.
- Add unrecognized-image hints, network retry/buffering indicators, and camera permission recovery UI.
- **Field Validation Matrix (Section 12):**
  - Indoor warm/cool lighting & outdoor daylight.
  - Glossy vs. matte physical prints (glare resilience).
  - Different print sizes (4x6, 5x7, A4).
  - Low-detail photos & near-duplicate photo warning workflow.
  - Cross-device Android Chrome / Samsung Internet / iOS Safari testing.
