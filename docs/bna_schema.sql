-- ============================================================================
-- BNA (Brain Neural Architecture) Project - PostgreSQL Database Schema
-- Version: 3.2.0
-- Dialect: PostgreSQL 14+
-- ============================================================================

-- Enable UUID extension if supported
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Clean drop (for fresh recreation if needed)
-- DROP TABLE IF EXISTS bna_password_resets CASCADE;
-- DROP TABLE IF EXISTS bna_sessions CASCADE;
-- DROP TABLE IF EXISTS bna_tasks CASCADE;
-- DROP TABLE IF EXISTS bna_projects CASCADE;
-- DROP TABLE IF EXISTS bna_data_records CASCADE;
-- DROP TABLE IF EXISTS bna_settings CASCADE;
-- DROP TABLE IF EXISTS bna_users CASCADE;

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE
-- Stores BNA project members, role-based access control, and hashed credentials
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    password_salt VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'engineer', 'analyst', 'viewer')),
    status VARCHAR(32) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
    avatar_url TEXT,
    department VARCHAR(100) DEFAULT 'General Engineering',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_users_email ON bna_users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_bna_users_role ON bna_users (role);
CREATE INDEX IF NOT EXISTS idx_bna_users_status ON bna_users (status);

-- ----------------------------------------------------------------------------
-- 2. PROJECTS TABLE
-- Tracks core BNA neural initiatives, repositories, pipelines, and architecture models
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_projects (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    owner_id VARCHAR(64) REFERENCES bna_users(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active' CHECK (status IN ('planning', 'active', 'paused', 'completed', 'archived')),
    priority VARCHAR(32) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    repository_url TEXT,
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    start_date DATE,
    target_end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_projects_code ON bna_projects (code);
CREATE INDEX IF NOT EXISTS idx_bna_projects_owner ON bna_projects (owner_id);
CREATE INDEX IF NOT EXISTS idx_bna_projects_status ON bna_projects (status);

-- ----------------------------------------------------------------------------
-- 3. TASKS TABLE
-- Granular issues, neural optimization milestones, and engineering deliverables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_tasks (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES bna_projects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    task_type VARCHAR(32) NOT NULL DEFAULT 'task' CHECK (task_type IN ('task', 'bug', 'feature', 'research', 'epic')),
    status VARCHAR(32) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'in_review', 'done', 'blocked')),
    priority VARCHAR(32) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    assigned_to VARCHAR(64) REFERENCES bna_users(id) ON DELETE SET NULL,
    created_by VARCHAR(64) REFERENCES bna_users(id) ON DELETE SET NULL,
    estimated_hours NUMERIC(6, 2) DEFAULT 0.00,
    logged_hours NUMERIC(6, 2) DEFAULT 0.00,
    due_date TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_tasks_project ON bna_tasks (project_id);
CREATE INDEX IF NOT EXISTS idx_bna_tasks_assigned ON bna_tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_bna_tasks_status ON bna_tasks (status);
CREATE INDEX IF NOT EXISTS idx_bna_tasks_priority ON bna_tasks (priority);
CREATE INDEX IF NOT EXISTS idx_bna_tasks_due_date ON bna_tasks (due_date);

-- ----------------------------------------------------------------------------
-- 4. REFRESH TOKENS & SESSIONS TABLE
-- Supports stateful session management, multi-device tracking, and instant invalidation
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES bna_users(id) ON DELETE CASCADE,
    refresh_token VARCHAR(255) NOT NULL UNIQUE,
    user_agent TEXT,
    ip_address VARCHAR(45),
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_sessions_user ON bna_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_bna_sessions_token ON bna_sessions (refresh_token);
CREATE INDEX IF NOT EXISTS idx_bna_sessions_expires ON bna_sessions (expires_at);

-- ----------------------------------------------------------------------------
-- 5. PASSWORD RESET TOKENS TABLE
-- Secure short-lived OTP/tokens with single-use enforcement
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_password_resets (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES bna_users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_pwd_resets_user ON bna_password_resets (user_id);
CREATE INDEX IF NOT EXISTS idx_bna_pwd_resets_token ON bna_password_resets (token_hash);

-- ----------------------------------------------------------------------------
-- 6. DATA & TELEMETRY RECORDS TABLE
-- Neural model weights, telemetry dumps, and inference benchmarking logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_data_records (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft', 'archived')),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by VARCHAR(64) REFERENCES bna_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bna_data_category ON bna_data_records (category);
CREATE INDEX IF NOT EXISTS idx_bna_data_status ON bna_data_records (status);
CREATE INDEX IF NOT EXISTS idx_bna_data_payload_gin ON bna_data_records USING GIN (payload);

-- ----------------------------------------------------------------------------
-- 7. SETTINGS & SYSTEM CONFIGURATION TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bna_settings (
    id VARCHAR(64) PRIMARY KEY,
    environment VARCHAR(32) NOT NULL DEFAULT 'production',
    sync_interval_seconds INTEGER NOT NULL DEFAULT 300,
    notification_channels TEXT[] DEFAULT ARRAY['email', 'webhook', 'in_app']::TEXT[],
    maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
    rate_limit_per_minute INTEGER NOT NULL DEFAULT 1200,
    features JSONB NOT NULL DEFAULT '{
        "autoScaling": true,
        "realTimeGrounding": true,
        "auditLogging": true,
        "sweetheartGreeting": true,
        "dailyAffirmations": true
    }'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- AUTOMATIC TIMESTAMP UPDATE TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION bna_trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bna_users_updated_at
    BEFORE UPDATE ON bna_users
    FOR EACH ROW
    EXECUTE FUNCTION bna_trigger_set_timestamp();

CREATE TRIGGER bna_projects_updated_at
    BEFORE UPDATE ON bna_projects
    FOR EACH ROW
    EXECUTE FUNCTION bna_trigger_set_timestamp();

CREATE TRIGGER bna_tasks_updated_at
    BEFORE UPDATE ON bna_tasks
    FOR EACH ROW
    EXECUTE FUNCTION bna_trigger_set_timestamp();

CREATE TRIGGER bna_data_records_updated_at
    BEFORE UPDATE ON bna_data_records
    FOR EACH ROW
    EXECUTE FUNCTION bna_trigger_set_timestamp();
