CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto; -- Hỗ trợ mã hóa

-- Bảng Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Bảng Login History (Áp dụng Envelope Encryption cho IP)
CREATE TABLE IF NOT EXISTS login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(255),
    
    -- Cột dữ liệu IP đã mã hóa
    ip_ciphertext TEXT NOT NULL, 
    ip_encrypted_data_key TEXT NOT NULL,
    ip_iv TEXT NOT NULL,
    ip_blind_index VARCHAR(64), -- Mã hash của IP để tìm kiếm (không thể giải mã ngược)
    
    country VARCHAR(10),
    user_agent TEXT,
    risk_score NUMERIC(5,2) DEFAULT 0.0,
    decision VARCHAR(20) NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Bảng Failed Attempts (Rate Limiting - Cần lưu IP nguyên bản để đếm)
CREATE TABLE IF NOT EXISTS failed_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(20) NOT NULL,
    identifier VARCHAR(255) NOT NULL,
    count INTEGER DEFAULT 1,
    block_level INTEGER DEFAULT 0,
    first_attempt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    blocked_until TIMESTAMP WITH TIME ZONE,
    UNIQUE(type, identifier)
);

CREATE INDEX idx_login_history_username ON login_history(username);
CREATE INDEX idx_login_history_timestamp ON login_history(timestamp DESC);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_login_ip_blind ON login_history(ip_blind_index);