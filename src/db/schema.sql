CREATE TABLE IF NOT EXISTS repos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  url TEXT,
  last_scanned TEXT,
  scan_status TEXT NOT NULL DEFAULT 'pending',
  metadata TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS integrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  repo_id INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  version TEXT,
  summary TEXT,
  usage_description TEXT,
  status TEXT NOT NULL DEFAULT 'discovered',
  metadata TEXT NOT NULL DEFAULT '{}',
  source_locations TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_repo_id INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  target_integration_id INTEGER REFERENCES integrations(id) ON DELETE SET NULL,
  target_repo_id INTEGER REFERENCES repos(id) ON DELETE SET NULL,
  relationship TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'medium',
  evidence TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS analysis_cache (
  repo_id INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  file_hash TEXT NOT NULL,
  analysis_result TEXT NOT NULL,
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (repo_id, file_hash)
);

CREATE INDEX IF NOT EXISTS idx_integrations_repo ON integrations(repo_id);
CREATE INDEX IF NOT EXISTS idx_connections_source ON connections(source_repo_id);
CREATE INDEX IF NOT EXISTS idx_connections_target_repo ON connections(target_repo_id);
