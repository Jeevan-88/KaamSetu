-- KaamSetu Cooperative Gig Services Platform (SIH26089)
-- Production Cloud Schema for AWS RDS PostgreSQL 16 + pgvector
-- Mirrors local SQLite FTS5 RAG schema (kaamsetu_knowledge.db) for zero-drift deployment.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Normalized Devices & Service Categories Hierarchy
CREATE TABLE IF NOT EXISTS ks_devices (
    id              BIGSERIAL PRIMARY KEY,
    slug            TEXT UNIQUE NOT NULL,
    title           TEXT NOT NULL,
    parent_category TEXT NOT NULL DEFAULT 'General',
    service_domain  TEXT NOT NULL DEFAULT 'electronics', -- electronics, plumbing, electrical, appliance, automotive, carpentry, household
    source_type     TEXT NOT NULL DEFAULT 'ifixit_device', -- ifixit_device, kaamsetu_household
    summary         TEXT NOT NULL DEFAULT '',
    troubleshooting TEXT NOT NULL DEFAULT '',
    subdevices      JSONB NOT NULL DEFAULT '[]'::jsonb,
    search_vector   TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(parent_category, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(summary, '') || ' ' || coalesce(troubleshooting, '')), 'C')
    ) STORED,
    embedding       VECTOR(768),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_devices_tsv ON ks_devices USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_ks_devices_trgm ON ks_devices USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_ks_devices_vec ON ks_devices USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- 2. Structured Repair & Self-Help Guides (copyright-safe paraphrased/structured metadata)
CREATE TABLE IF NOT EXISTS ks_guides (
    id              BIGSERIAL PRIMARY KEY,
    slug            TEXT UNIQUE NOT NULL,
    title           TEXT NOT NULL,
    device_name     TEXT NOT NULL DEFAULT '',
    service_domain  TEXT NOT NULL DEFAULT 'electronics',
    guide_type      TEXT NOT NULL DEFAULT 'repair', -- repair, teardown, household_sop
    difficulty      TEXT NOT NULL DEFAULT 'Moderate',
    risk_level      TEXT NOT NULL DEFAULT 'low', -- low, medium, high (Safety-Risk Gate)
    summary         TEXT NOT NULL DEFAULT '',
    tools           JSONB NOT NULL DEFAULT '[]'::jsonb,
    parts           JSONB NOT NULL DEFAULT '[]'::jsonb,
    steps           JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{stepNo, instruction, safetyHint, visualCue}]
    local_media_ref TEXT NOT NULL DEFAULT '',
    search_vector   TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(device_name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(summary, '')), 'C')
    ) STORED,
    embedding       VECTOR(768),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_guides_tsv ON ks_guides USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_ks_guides_domain ON ks_guides (service_domain, risk_level);
CREATE INDEX IF NOT EXISTS idx_ks_guides_vec ON ks_guides USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- 3. Multi-Turn Conversational Agent Sessions & DIY Attempt Ledger
CREATE TABLE IF NOT EXISTS ks_conversation_sessions (
    session_id          TEXT PRIMARY KEY,
    user_email          TEXT NOT NULL,
    language            TEXT NOT NULL DEFAULT 'en',
    detected_domain     TEXT NOT NULL DEFAULT '',
    detected_device     TEXT NOT NULL DEFAULT '',
    detected_symptom    TEXT NOT NULL DEFAULT '',
    safety_blocked      BOOLEAN NOT NULL DEFAULT FALSE,
    risk_reason         TEXT NOT NULL DEFAULT '',
    recommended_mode    TEXT NOT NULL DEFAULT '', -- diy | fixer | clarify
    turn_history        JSONB NOT NULL DEFAULT '[]'::jsonb,
    diy_attempt_log     JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Privacy-Safe Dispatch & Bid Escrow Reference
CREATE TABLE IF NOT EXISTS ks_service_dispatches (
    bid_id              TEXT PRIMARY KEY,
    customer_email      TEXT NOT NULL,
    service_domain      TEXT NOT NULL,
    ai_summary          TEXT NOT NULL,
    diy_attempt_summary TEXT NOT NULL DEFAULT '',
    proposed_budget     NUMERIC(10, 2) NOT NULL CHECK (proposed_budget >= 60.00),
    status              TEXT NOT NULL DEFAULT 'open', -- open, accepted, address_shared, completed, escrowed
    accepted_fixer      TEXT DEFAULT NULL,
    customer_phone      TEXT DEFAULT NULL, -- Revealed ONLY after fixer acceptance
    customer_address    TEXT DEFAULT NULL, -- Shared in chat ONLY after fixer acceptance
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
