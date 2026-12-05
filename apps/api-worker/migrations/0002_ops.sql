-- 定时备份的台账：每次跑完（无论成败）留一行，运维页据此判断“昨天那趟有没有跑成”
CREATE TABLE IF NOT EXISTS backup_runs (
  id          TEXT PRIMARY KEY,
  storage_key TEXT,
  size        INTEGER,
  status      TEXT NOT NULL DEFAULT 'ok',
  message     TEXT,
  trigger     TEXT NOT NULL DEFAULT 'cron',
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_backup_runs_created ON backup_runs (created_at);
