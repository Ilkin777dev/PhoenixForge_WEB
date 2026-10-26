CREATE TABLE IF NOT EXISTS hosted_admin_sessions (
    token_hash TEXT PRIMARY KEY,
    admin_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS hosted_admin_sessions_expiry_idx
    ON hosted_admin_sessions (expires_at);

CREATE TABLE IF NOT EXISTS hosted_admin_login_limits (
    bucket_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS hosted_admin_login_limits_expiry_idx
    ON hosted_admin_login_limits (expires_at);