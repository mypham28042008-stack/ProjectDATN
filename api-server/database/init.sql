CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    api_key_hash VARCHAR(64) UNIQUE NOT NULL,
    type SMALLINT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    username VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'EMPLOYEE',
    email_ciphertext TEXT,
    email_encrypted_data_key TEXT,
    email_iv TEXT,
    email_blind_index VARCHAR(64),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tenant_id, username)
);

CREATE TABLE IF NOT EXISTS login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(255) NOT NULL,
    ip_ciphertext TEXT NOT NULL,
    ip_encrypted_data_key TEXT NOT NULL,
    ip_iv TEXT NOT NULL,
    ip_blind_index VARCHAR(64),
    user_agent_ciphertext TEXT,
    user_agent_encrypted_data_key TEXT,
    user_agent_iv TEXT,
    country VARCHAR(16) DEFAULT 'Unknown',
    asn INTEGER DEFAULT 0,
    user_agent TEXT,
    risk_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    decision VARCHAR(20) NOT NULL,
    reason VARCHAR(255),
    integrity_hash VARCHAR(64),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS failed_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL,
    identifier VARCHAR(255) NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    block_level INTEGER NOT NULL DEFAULT 0,
    first_attempt TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    blocked_until TIMESTAMPTZ,
    UNIQUE (tenant_id, type, identifier)
);

CREATE TABLE IF NOT EXISTS otp_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    resend_count INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) UNIQUE NOT NULL,
    refresh_token_hash VARCHAR(64) UNIQUE,
    ip_blind_index VARCHAR(64),
    user_agent_hash VARCHAR(64),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS training_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id VARCHAR(32),
    model_name VARCHAR(100) NOT NULL,
    dataset_name VARCHAR(255),
    num_samples INTEGER,
    threshold NUMERIC(6,4),
    precision_score NUMERIC(6,4),
    recall_score NUMERIC(6,4),
    f1_score NUMERIC(6,4),
    accuracy NUMERIC(6,4),
    pr_auc NUMERIC(6,4),
    roc_auc NUMERIC(6,4),
    fn_rate NUMERIC(6,4),
    fp_rate NUMERIC(6,4),
    is_selected BOOLEAN NOT NULL DEFAULT FALSE,
    train_time_seconds NUMERIC(10,3),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    low_risk_threshold INTEGER NOT NULL DEFAULT 35,
    high_risk_threshold INTEGER NOT NULL DEFAULT 75,
    max_attempts_user INTEGER NOT NULL DEFAULT 5,
    max_attempts_ip INTEGER NOT NULL DEFAULT 20,
    otp_ttl_minutes INTEGER NOT NULL DEFAULT 5,
    otp_max_attempts INTEGER NOT NULL DEFAULT 5,
    otp_max_resends INTEGER NOT NULL DEFAULT 3,
    concurrent_window_minutes INTEGER NOT NULL DEFAULT 5,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS config_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_username VARCHAR(255) NOT NULL,
    setting_key VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_login_history_tenant_ts ON login_history(tenant_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_login_history_tenant_user ON login_history(tenant_id, username);
CREATE INDEX IF NOT EXISTS idx_login_history_ip_blind ON login_history(ip_blind_index);
CREATE INDEX IF NOT EXISTS idx_users_tenant_username ON users(tenant_id, username);
CREATE INDEX IF NOT EXISTS idx_otp_tenant_user ON otp_tokens(tenant_id, username, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_tenant_user ON sessions(tenant_id, user_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_tenant_ts ON config_audit_logs(tenant_id, created_at DESC);

INSERT INTO tenants (code, name, api_key_hash, type)
VALUES
  ('tenant_a', 'To chuc Demo A (HRM)', encode(digest('demo_tenant_key_a_2026', 'sha256'), 'hex'), 1),
  ('tenant_b', 'To chuc Demo B (Portal)', encode(digest('demo_tenant_key_b_2026', 'sha256'), 'hex'), 2)
ON CONFLICT (code) DO NOTHING;

INSERT INTO system_config (tenant_id)
SELECT id FROM tenants
ON CONFLICT (tenant_id) DO NOTHING;
