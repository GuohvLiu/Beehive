-- SQLite 与 D1 同构，一份文件两边通用；MySQL 版另起 0001_init.mysql.sql
-- 约定：主键用 TEXT（uuid/ulid）、时间一律 INTEGER 毫秒、布尔用 0/1

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'viewer',
  status        TEXT NOT NULL DEFAULT 'active',
  created_at    INTEGER NOT NULL,
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  ip         TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS projects (
  id            TEXT PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  description   TEXT,
  features_json TEXT NOT NULL DEFAULT '[]',
  status        TEXT NOT NULL DEFAULT 'active',
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS licenses (
  id             TEXT PRIMARY KEY,
  project_id     TEXT NOT NULL,
  machine_id     TEXT NOT NULL,
  customer_json  TEXT NOT NULL DEFAULT '{}',
  features_json  TEXT NOT NULL DEFAULT '[]',
  max_users      INTEGER,
  max_devices    INTEGER,
  issued_at      INTEGER NOT NULL,
  expires_at     INTEGER,
  key_id         TEXT NOT NULL,
  signature      TEXT NOT NULL,
  content        TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'active',
  revoked_at     INTEGER,
  revoked_reason TEXT,
  created_at     INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects (id)
);
CREATE INDEX IF NOT EXISTS idx_licenses_project ON licenses (project_id);
CREATE INDEX IF NOT EXISTS idx_licenses_machine ON licenses (machine_id);
CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses (status);

CREATE TABLE IF NOT EXISTS login_attempts (
  id         TEXT PRIMARY KEY,
  username   TEXT NOT NULL,
  ip         TEXT,
  success    INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_name ON login_attempts (username, created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT,
  action      TEXT NOT NULL,
  target      TEXT,
  detail_json TEXT,
  ip          TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);
