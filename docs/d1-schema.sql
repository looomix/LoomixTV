-- LoomixTV · Cloudflare D1 完整初始化脚本（一次执行）
-- 用法：Cloudflare 控制台 → Storage & Databases → D1 → 选中你的库 → Console → 粘贴本文件全部内容 → Execute
-- 内容 = docs/D1初始化.md 的基础表结构 + migrations/ 下的增量迁移，按时间顺序拼合。
-- 全新库执行一次即可；已是旧版库请按 docs/D1_MIGRATION.md 单独跑增量。

-- ========== 基础表结构（docs/D1初始化.md） ==========
CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  password TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE TABLE IF NOT EXISTS play_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  source_name TEXT NOT NULL,
  cover TEXT NOT NULL,
  year TEXT NOT NULL,
  index_episode INTEGER NOT NULL,
  total_episodes INTEGER NOT NULL,
  play_time INTEGER NOT NULL,
  total_time INTEGER NOT NULL,
  save_time INTEGER NOT NULL,
  search_title TEXT,
  UNIQUE(username, key)
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  source_name TEXT NOT NULL,
  cover TEXT NOT NULL,
  year TEXT NOT NULL,
  total_episodes INTEGER NOT NULL,
  save_time INTEGER NOT NULL,
  UNIQUE(username, key)
);

CREATE TABLE IF NOT EXISTS search_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  keyword TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  UNIQUE(username, keyword)
);

CREATE TABLE IF NOT EXISTS admin_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  config TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE TABLE IF NOT EXISTS skip_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  key TEXT NOT NULL,
  source TEXT NOT NULL,
  video_id TEXT NOT NULL,
  title TEXT NOT NULL,
  segments TEXT NOT NULL,
  updated_time INTEGER NOT NULL,
  UNIQUE(username, key)
);

-- 基本索引
CREATE INDEX IF NOT EXISTS idx_play_records_username ON play_records(username);
CREATE INDEX IF NOT EXISTS idx_favorites_username ON favorites(username);
CREATE INDEX IF NOT EXISTS idx_search_history_username ON search_history(username);
CREATE INDEX IF NOT EXISTS idx_skip_configs_username ON skip_configs(username);

-- 复合索引优化查询性能
-- 播放记录：用户名+键值的复合索引，用于快速查找特定记录
CREATE INDEX IF NOT EXISTS idx_play_records_username_key ON play_records(username, key);
-- 播放记录：用户名+保存时间的复合索引，用于按时间排序的查询
CREATE INDEX IF NOT EXISTS idx_play_records_username_save_time ON play_records(username, save_time DESC);

-- 收藏：用户名+键值的复合索引，用于快速查找特定收藏
CREATE INDEX IF NOT EXISTS idx_favorites_username_key ON favorites(username, key);
-- 收藏：用户名+保存时间的复合索引，用于按时间排序的查询
CREATE INDEX IF NOT EXISTS idx_favorites_username_save_time ON favorites(username, save_time DESC);

-- 搜索历史：用户名+关键词的复合索引，用于快速查找/删除特定搜索记录
CREATE INDEX IF NOT EXISTS idx_search_history_username_keyword ON search_history(username, keyword);
-- 搜索历史：用户名+创建时间的复合索引，用于按时间排序的查询
CREATE INDEX IF NOT EXISTS idx_search_history_username_created_at ON search_history(username, created_at DESC);

-- 搜索历史清理查询的优化索引
CREATE INDEX IF NOT EXISTS idx_search_history_username_id_created_at ON search_history(username, id, created_at DESC);

-- 跳过配置索引
-- 跳过配置：用户名+键值的复合索引，用于快速查找特定配置
CREATE INDEX IF NOT EXISTS idx_skip_configs_username_key ON skip_configs(username, key);
-- 跳过配置：用户名+更新时间的复合索引，用于按时间排序的查询
CREATE INDEX IF NOT EXISTS idx_skip_configs_username_updated_time ON skip_configs(username, updated_time DESC);

-- ========== migrations/2026-05-09_cloudflare_source_ranking.sql ==========
CREATE TABLE IF NOT EXISTS source_probe_runs (
  id TEXT PRIMARY KEY,
  trigger_type TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  status TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS source_probe_results (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  source_key TEXT NOT NULL,
  source_name TEXT NOT NULL,
  title_sample TEXT,
  episode_url TEXT NOT NULL,
  playback_domain TEXT,
  probe_kind TEXT NOT NULL,
  probe_reason TEXT,
  upstream_status INTEGER,
  probe_time_ms INTEGER,
  resolution_label TEXT,
  first_segment_latency_ms INTEGER,
  first_segment_speed_kbps REAL,
  measured_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS source_rank_snapshots (
  id TEXT PRIMARY KEY,
  source_key TEXT NOT NULL,
  playback_domain TEXT,
  window_key TEXT NOT NULL,
  health_score REAL NOT NULL,
  quality_score REAL NOT NULL,
  speed_score REAL NOT NULL,
  stability_score REAL NOT NULL,
  final_score REAL NOT NULL,
  success_rate REAL NOT NULL,
  direct_rate REAL NOT NULL,
  proxy_rate REAL NOT NULL,
  unavailable_rate REAL NOT NULL,
  sample_count INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playback_feedback_events (
  id TEXT PRIMARY KEY,
  source_key TEXT NOT NULL,
  playback_domain TEXT,
  title TEXT,
  playback_mode TEXT NOT NULL,
  startup_success INTEGER NOT NULL,
  startup_time_ms INTEGER,
  switched_to_proxy INTEGER NOT NULL DEFAULT 0,
  browser_quality TEXT,
  browser_ping_ms INTEGER,
  browser_speed_label TEXT,
  session_error TEXT,
  recorded_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_probe_results_source_time
ON source_probe_results(source_key, measured_at DESC);

CREATE INDEX IF NOT EXISTS idx_rank_snapshots_source_window
ON source_rank_snapshots(source_key, window_key, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rank_snapshots_source_window_unique
ON source_rank_snapshots(source_key, window_key);

CREATE INDEX IF NOT EXISTS idx_rank_snapshots_window_score
ON source_rank_snapshots(window_key, final_score DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_source_time
ON playback_feedback_events(source_key, recorded_at DESC);

-- ========== migrations/2026-05-22_registration_abuse_protection.sql ==========
CREATE TABLE IF NOT EXISTS registration_invites (
  code TEXT PRIMARY KEY,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_registration_invites_disabled
  ON registration_invites(disabled);

CREATE TABLE IF NOT EXISTS registration_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_registration_audit_ip_created
  ON registration_audit(ip, created_at);

-- ========== migrations/2026-05-28_play_records_optimization.sql ==========
CREATE TABLE play_records_new (
  username TEXT NOT NULL,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  source_name TEXT NOT NULL,
  cover TEXT NOT NULL,
  year TEXT NOT NULL,
  index_episode INTEGER NOT NULL,
  total_episodes INTEGER NOT NULL,
  play_time INTEGER NOT NULL,
  total_time INTEGER NOT NULL,
  save_time INTEGER NOT NULL,
  search_title TEXT,
  PRIMARY KEY (username, key)
);

INSERT INTO play_records_new (
  username,
  key,
  title,
  source_name,
  cover,
  year,
  index_episode,
  total_episodes,
  play_time,
  total_time,
  save_time,
  search_title
)
SELECT
  username,
  key,
  title,
  source_name,
  cover,
  year,
  index_episode,
  total_episodes,
  play_time,
  total_time,
  save_time,
  search_title
FROM play_records;

DROP TABLE play_records;
ALTER TABLE play_records_new RENAME TO play_records;

CREATE INDEX IF NOT EXISTS idx_play_records_username_save_time
ON play_records(username, save_time DESC);

-- ========== migrations/2026-05-31_playback_debug_logs.sql ==========
CREATE TABLE IF NOT EXISTS playback_debug_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  source_key TEXT,
  playback_url TEXT,
  playback_domain TEXT,
  title TEXT,
  runtime TEXT,
  playlist_filter TEXT,
  segment_mode TEXT,
  recovery_profile TEXT,
  current_time REAL,
  duration REAL,
  ready_state INTEGER,
  network_state INTEGER,
  paused INTEGER,
  ended INTEGER,
  details_json TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playback_debug_logs_created_at
  ON playback_debug_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_playback_debug_logs_session_id
  ON playback_debug_logs(session_id, created_at DESC);

-- ========== migrations/2026-07-14_play_records_route_preferences.sql ==========
-- M4: persist resume-route preferences on Watch Progress contentKey records.
ALTER TABLE play_records ADD COLUMN route_source TEXT;
ALTER TABLE play_records ADD COLUMN route_id TEXT;

-- ========== migrations/2026-07-18_ad_skip_configs.sql ==========
-- Ad Skip Window persistence (ADR 0004 / #38)
-- Shared within one deployment; keyed by (source, id, episodeIndex).

CREATE TABLE IF NOT EXISTS ad_skip_configs (
  key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  video_id TEXT NOT NULL,
  episode_index INTEGER NOT NULL,
  windows TEXT NOT NULL,
  updated_time INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ad_skip_configs_source_video_episode
  ON ad_skip_configs(source, video_id, episode_index);

CREATE INDEX IF NOT EXISTS idx_ad_skip_configs_updated_time
  ON ad_skip_configs(updated_time DESC);

-- ========== migrations/2026-07-22_playback_feedback_platform.sql ==========
ALTER TABLE playback_feedback_events ADD COLUMN platform TEXT;

-- ========== migrations/2026-07-23_login_security_events.sql ==========
CREATE TABLE IF NOT EXISTS login_security_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_key TEXT NOT NULL,
  success INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_login_security_attempt_window
  ON login_security_events(attempt_key, created_at);

-- ========== migrations/2026-10-26_playback_quality.sql ==========
CREATE TABLE IF NOT EXISTS playback_quality (
  owner TEXT NOT NULL,
  session_id TEXT NOT NULL,
  round_id INTEGER NOT NULL,
  root_round_id INTEGER NOT NULL,
  row_kind TEXT NOT NULL CHECK (row_kind IN ('round', 'source')),
  attempt_id INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'terminal')),
  outcome TEXT,
  content_key TEXT,
  episode_index INTEGER NOT NULL,
  source_key TEXT,
  platform TEXT NOT NULL,
  runtime TEXT NOT NULL,
  entry_kind TEXT NOT NULL,
  round_reason TEXT NOT NULL,
  source_reason TEXT,
  release_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  elapsed_ms REAL NOT NULL,
  active_wait_ms REAL NOT NULL,
  click_to_frame_ms REAL,
  page_to_frame_ms REAL,
  source_to_frame_ms REAL,
  frame_evidence TEXT,
  had_hidden INTEGER NOT NULL,
  autoplay_blocked INTEGER NOT NULL,
  prompt_choice TEXT,
  next_round_id INTEGER,
  day_key TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner, session_id, round_id, row_kind, attempt_id)
);

CREATE INDEX IF NOT EXISTS idx_playback_quality_day
ON playback_quality(day_key, release_id, row_kind);
CREATE INDEX IF NOT EXISTS idx_playback_quality_owner_day
ON playback_quality(owner, day_key);
CREATE INDEX IF NOT EXISTS idx_playback_quality_chain
ON playback_quality(owner, session_id, root_round_id, row_kind, round_id);
CREATE INDEX IF NOT EXISTS idx_playback_quality_retention
ON playback_quality(received_at);

-- ========== migrations/2026-11-19_drop_registration_invites.sql ==========
-- 移除注册邀请码模块：邀请码功能已下线，相关表不再使用。
DROP INDEX IF EXISTS idx_registration_invites_disabled;
DROP TABLE IF EXISTS registration_invites;
