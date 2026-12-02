-- AR Photo Frame MVP - Initial PostgreSQL Schema

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Administrators
CREATE TABLE IF NOT EXISTS admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ
);

-- 2. AR Experiences
CREATE TABLE IF NOT EXISTS ar_experiences (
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
CREATE TABLE IF NOT EXISTS photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    raw_storage_path TEXT NOT NULL,
    processed_storage_path TEXT,
    thumbnail_path TEXT,
    width_px INT,
    height_px INT,
    aspect_ratio NUMERIC(10, 6),
    phash TEXT,
    feature_score INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Uploaded Videos
CREATE TABLE IF NOT EXISTS videos (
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
CREATE TABLE IF NOT EXISTS ar_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_code TEXT UNIQUE NOT NULL,
    experience_id UUID UNIQUE NOT NULL REFERENCES ar_experiences(id) ON DELETE CASCADE,
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE RESTRICT,
    is_compiled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Photo-to-Video Associations (Enforces 1 active video per experience)
CREATE TABLE IF NOT EXISTS media_associations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experience_id UUID NOT NULL REFERENCES ar_experiences(id) ON DELETE CASCADE,
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES videos(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_video_per_experience
    ON media_associations (experience_id) WHERE is_active = TRUE;

-- 7. Compiled MindAR Target Catalogues (Atomic Versioning)
CREATE TABLE IF NOT EXISTS target_catalogues (
    version BIGSERIAL PRIMARY KEY,
    mind_file_path TEXT NOT NULL,
    manifest_json JSONB NOT NULL,
    target_count INT NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_single_current_catalogue
    ON target_catalogues (is_current) WHERE is_current = TRUE;
