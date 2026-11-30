-- ============================================================================
-- BNA (Brain Neural Architecture) Project - PostgreSQL Seed Data
-- ============================================================================

-- 1. SEED USERS
-- Default passwords for seed accounts: "BnaSecure2026!"
-- PBKDF2 10000 iterations with sha512
INSERT INTO bna_users (id, name, email, password_hash, password_salt, role, status, department, metadata)
VALUES
(
    'bna_usr_001',
    'Azan Tariq',
    'azan@littleai.internal',
    'e982164f9bf5186b1695deec5d539ec72e9d21be93220e65bf3d82a5509927b2ce8f7319911e7379d76160e20d2394589d705d8656d02919335e23da67119e72',
    'a4f10928c03e918274d81239ab7612f0',
    'admin',
    'active',
    'Core Neural Systems',
    '{"title": "Chief Architect", "clearanceLevel": 5, "github": "azantariq"}'::jsonb
),
(
    'bna_usr_002',
    'Dr. Sarah Chen',
    'sarah.chen@bna.internal',
    'e982164f9bf5186b1695deec5d539ec72e9d21be93220e65bf3d82a5509927b2ce8f7319911e7379d76160e20d2394589d705d8656d02919335e23da67119e72',
    'a4f10928c03e918274d81239ab7612f0',
    'engineer',
    'active',
    'Neural Network Optimization',
    '{"title": "Staff ML Scientist", "clearanceLevel": 4, "orcid": "0000-0002-1825-0097"}'::jsonb
),
(
    'bna_usr_003',
    'Hamza Malik',
    'hamza@bna.internal',
    'e982164f9bf5186b1695deec5d539ec72e9d21be93220e65bf3d82a5509927b2ce8f7319911e7379d76160e20d2394589d705d8656d02919335e23da67119e72',
    'a4f10928c03e918274d81239ab7612f0',
    'analyst',
    'active',
    'Inference Telemetry & Analytics',
    '{"title": "Senior Telemetry Analyst", "clearanceLevel": 3}'::jsonb
),
(
    'bna_usr_004',
    'Elena Rostova',
    'elena.r@bna.internal',
    'e982164f9bf5186b1695deec5d539ec72e9d21be93220e65bf3d82a5509927b2ce8f7319911e7379d76160e20d2394589d705d8656d02919335e23da67119e72',
    'a4f10928c03e918274d81239ab7612f0',
    'viewer',
    'active',
    'Product Quality Assurance',
    '{"title": "QA Lead", "clearanceLevel": 2}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    email = EXCLUDED.email;

-- 2. SEED PROJECTS
INSERT INTO bna_projects (id, code, name, description, owner_id, status, priority, repository_url, tags, start_date, target_end_date)
VALUES
(
    'bna_prj_001',
    'BNA-CORE-3',
    'Neural Architecture v3.2 Core Engine',
    'Next-generation cognitive routing engine with sub-20ms inference latency, hybrid grounding, and streaming embeddings.',
    'bna_usr_001',
    'active',
    'critical',
    'https://github.com/littleai/bna-neural-core',
    ARRAY['neural-net', 'low-latency', 'gemini-3.8', 'production'],
    '2026-01-01',
    '2026-12-31'
),
(
    'bna_prj_002',
    'BNA-AFFIRM-SYNC',
    'Emotional Resonance & Affirmations Platform',
    'Personalized daily affirmations generation combining user session state, long-term memory vault, and breathwork cadence.',
    'bna_usr_002',
    'active',
    'high',
    'https://github.com/littleai/affirmations-sync',
    ARRAY['mindfulness', 'audio-tts', 'gemini-flash', 'personalization'],
    '2026-03-01',
    '2026-09-30'
),
(
    'bna_prj_003',
    'BNA-TELEMETRY-HUB',
    'Autonomous Observability & Telemetry Gateway',
    'Distributed pipeline for tracing real-time model invocation metrics, token throughput, and p99 latency alerts.',
    'bna_usr_003',
    'planning',
    'medium',
    'https://github.com/littleai/bna-telemetry',
    ARRAY['telemetry', 'analytics', 'prometheus', 'cloud-sql'],
    '2026-05-15',
    '2026-11-30'
)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    description = EXCLUDED.description;

-- 3. SEED TASKS
INSERT INTO bna_tasks (id, project_id, title, description, task_type, status, priority, assigned_to, created_by, estimated_hours, due_date)
VALUES
(
    'bna_tsk_101',
    'bna_prj_001',
    'Optimize Tensor Quantization to FP16',
    'Benchmark FP16 versus INT8 precision weights on Gemini 3.8 inference graphs to reduce GPU memory footprint by 35%.',
    'feature',
    'in_progress',
    'critical',
    'bna_usr_002',
    'bna_usr_001',
    40.0,
    '2026-11-20 18:00:00+00'
),
(
    'bna_prj_001',
    'bna_prj_001',
    'Implement In-Memory JWT Session Blacklist',
    'Deploy fast JTI revocation set with Redis-compatible fallback to ensure instant logout invalidation across cluster.',
    'task',
    'done',
    'high',
    'bna_usr_001',
    'bna_usr_001',
    16.0,
    '2026-11-10 12:00:00+00'
),
(
    'bna_tsk_103',
    'bna_prj_002',
    'Integrate Urdu & Roman Urdu Phoneme Normalization',
    'Ensure SpeechSynthesisUtterance smoothly articulates Roman Urdu phrases with authentic vocal cadences and pitch balance.',
    'research',
    'in_review',
    'high',
    'bna_usr_002',
    'bna_usr_001',
    24.0,
    '2026-11-25 18:00:00+00'
),
(
    'bna_tsk_104',
    'bna_prj_003',
    'Provision Cloud SQL Developer Tier & Configure SSL Proxy',
    'Establish zero-scale PostgreSQL database instance with connection pooling (pg-pool) and automated schema migrations.',
    'task',
    'todo',
    'medium',
    'bna_usr_003',
    'bna_usr_001',
    12.0,
    '2026-12-05 18:00:00+00'
)
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    status = EXCLUDED.status;

-- 4. SEED DATA RECORDS
INSERT INTO bna_data_records (id, title, category, status, payload, created_by)
VALUES
(
    'bna_rec_101',
    'Flagship Neural Core Model Weights v3.0',
    'models',
    'published',
    '{"modelName": "gemini-3.8-flash", "parameters": "8B", "precision": "fp16", "benchmarkScore": 94.6, "checksum": "sha256-a9f4c382b01248"}'::jsonb,
    'bna_usr_001'
),
(
    'bna_rec_102',
    'Global Inference Latency & Grounding Report',
    'telemetry',
    'published',
    '{"averageLatencyMs": 18.4, "p99LatencyMs": 42.1, "throughputRps": 450, "groundingAccuracy": 0.982}'::jsonb,
    'bna_usr_002'
),
(
    'bna_rec_103',
    'Daily Affirmations & Emotion Resonance Analytics',
    'analytics',
    'published',
    '{"activeSessions": 1240, "averageSessionMinutes": 48, "topEmotions": ["happiness", "curiosity", "relief"]}'::jsonb,
    'bna_usr_003'
)
ON CONFLICT (id) DO UPDATE SET 
    title = EXCLUDED.title,
    payload = EXCLUDED.payload;

-- 5. SEED SYSTEM SETTINGS
INSERT INTO bna_settings (id, environment, sync_interval_seconds, notification_channels, maintenance_mode, rate_limit_per_minute, features)
VALUES
(
    'bna_global_config',
    'production',
    300,
    ARRAY['email', 'webhook', 'in_app']::TEXT[],
    FALSE,
    1200,
    '{
        "autoScaling": true,
        "realTimeGrounding": true,
        "auditLogging": true,
        "sweetheartGreeting": true,
        "dailyAffirmations": true,
        "jwtAuthEnabled": true
    }'::jsonb
)
ON CONFLICT (id) DO UPDATE SET 
    sync_interval_seconds = EXCLUDED.sync_interval_seconds,
    features = EXCLUDED.features;
