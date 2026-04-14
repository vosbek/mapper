# API Reference

## CLI Commands

### `beautiful scan <path>`

Scan a repository for integrations. Starts the web server, runs static and Claude analysis, persists results, and broadcasts progress over WebSocket.

```
beautiful scan <path> [options]
```

| Flag | Type | Default | Description |
|---|---|---|---|
| `--skip-claude` | boolean | `false` | Skip Claude analysis; run static parsers only |
| `--port <number>` | number | `3000` | HTTP/WebSocket server port |
| `--no-open` | boolean | `false` | Do not open the browser after scan completes |

**Examples**

```bash
beautiful scan .
beautiful scan /projects/my-api
beautiful scan ./backend --skip-claude
beautiful scan ./backend --port 8080 --no-open
```

---

### `beautiful explore <name-or-id>`

Look up a previously discovered integration by its name or numeric ID.

```
beautiful explore <name-or-id> [options]
```

| Flag | Type | Default | Description |
|---|---|---|---|
| `--skip-claude` | boolean | `false` | Reserved; currently unused by explore |

**Examples**

```bash
beautiful explore postgres
beautiful explore "AWS S3"
beautiful explore 42
```

If multiple integrations share the same name across repos, the command prints each match with its ID and asks you to retry with the ID.

---

### `beautiful serve`

Start the HTTP/WebSocket server on top of the existing database. No new scan is triggered. Use this to revisit results from a previous run.

```
beautiful serve [options]
```

| Flag | Type | Default | Description |
|---|---|---|---|
| `--port <number>` | number | `3000` | HTTP/WebSocket server port |

**Examples**

```bash
beautiful serve
beautiful serve --port 4000
```

---

### `beautiful export`

Export the current graph to a file.

```
beautiful export [options]
```

| Flag | Type | Default | Description |
|---|---|---|---|
| `-o, --output <file>` | string | `beautiful-graph.json` | Output file path |
| `-f, --format <format>` | string | `json` | Output format (currently only `json`) |

**Examples**

```bash
beautiful export
beautiful export -o ./reports/graph.json
beautiful export --output snapshot.json --format json
```

---

## WebSocket Protocol

Connect to `ws://localhost:<port>` (same port as the HTTP server). The server sends messages as JSON-serialised `WSMessage` objects.

### Message Types

#### `graph:update`

Sent immediately on connect and after every completed scan. Contains the full current graph.

```json
{
  "type": "graph:update",
  "data": {
    "nodes": [
      {
        "id": "repo-1",
        "label": "my-api",
        "type": "repo",
        "status": "completed",
        "metadata": { "language": "TypeScript", "framework": "Express" }
      },
      {
        "id": "integration-7",
        "label": "postgres",
        "type": "database",
        "status": "discovered",
        "metadata": { "version": "^14.0" }
      }
    ],
    "edges": [
      {
        "source": "repo-1",
        "target": "integration-7",
        "relationship": "reads_from",
        "confidence": "high"
      }
    ]
  }
}
```

#### `scan:started`

Sent when a scan begins.

```json
{
  "type": "scan:started",
  "repoName": "my-api"
}
```

#### `scan:progress`

Sent throughout the scan with human-readable status messages.

```json
{
  "type": "scan:progress",
  "message": "Running static analysis..."
}
```

```json
{
  "type": "scan:progress",
  "message": "Static analysis found 12 integrations"
}
```

```json
{
  "type": "scan:progress",
  "message": "Running Claude analysis..."
}
```

#### `scan:completed`

Sent when the scan finishes successfully.

```json
{
  "type": "scan:completed",
  "repoName": "my-api"
}
```

#### `scan:error`

Sent if the scan throws an unhandled error.

```json
{
  "type": "scan:error",
  "error": "ENOENT: no such file or directory, open '/path/package.json'"
}
```

### Node and Edge Shapes

**GraphNode**

```typescript
interface GraphNode {
  id: string;                                     // "repo-<id>" or "integration-<id>"
  label: string;                                  // Human-readable name
  type: 'repo' | 'dependency' | 'api' | 'database'
       | 'service' | 'queue' | 'storage' | 'auth';
  status: 'discovered' | 'analyzed' | 'unmapped' // integrations
        | 'pending' | 'scanning' | 'completed' | 'failed'; // repos
  metadata: Record<string, unknown>;
}
```

**GraphEdge**

```typescript
interface GraphEdge {
  source: string;          // GraphNode id
  target: string;          // GraphNode id
  relationship: 'depends_on' | 'calls_api' | 'reads_from'
              | 'writes_to' | 'publishes_to' | 'subscribes_to'
              | 'authenticates_with';
  confidence: 'high' | 'medium' | 'low';
}
```

---

## Database Schema

The SQLite database is stored as `beautiful.db` in the working directory where the CLI is run.

### `repos`

One row per scanned repository.

```sql
CREATE TABLE repos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  path        TEXT    NOT NULL UNIQUE,
  url         TEXT,
  last_scanned TEXT,
  scan_status TEXT    NOT NULL DEFAULT 'pending',
  metadata    TEXT    NOT NULL DEFAULT '{}'    -- JSON
);
```

`scan_status` values: `pending` | `scanning` | `completed` | `failed`

`metadata` JSON shape: `{ language?, framework?, description? }`

---

### `integrations`

Every integration discovered for a repo.

```sql
CREATE TABLE integrations (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  repo_id           INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  name              TEXT    NOT NULL,
  type              TEXT    NOT NULL,
  version           TEXT,
  summary           TEXT,
  usage_description TEXT,
  status            TEXT    NOT NULL DEFAULT 'discovered',
  metadata          TEXT    NOT NULL DEFAULT '{}',  -- JSON
  source_locations  TEXT    NOT NULL DEFAULT '[]'   -- JSON array of { file, line? }
);

CREATE INDEX idx_integrations_repo ON integrations(repo_id);
```

`type` values: `dependency` | `api` | `database` | `service` | `queue` | `storage` | `auth`

`status` values: `discovered` | `analyzed` | `unmapped`

---

### `connections`

Edges between a source repo and a target integration or target repo.

```sql
CREATE TABLE connections (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  source_repo_id        INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  target_integration_id INTEGER REFERENCES integrations(id) ON DELETE SET NULL,
  target_repo_id        INTEGER REFERENCES repos(id)        ON DELETE SET NULL,
  relationship          TEXT    NOT NULL,
  confidence            TEXT    NOT NULL DEFAULT 'medium',
  evidence              TEXT    NOT NULL DEFAULT '{}'  -- JSON
);

CREATE INDEX idx_connections_source       ON connections(source_repo_id);
CREATE INDEX idx_connections_target_repo  ON connections(target_repo_id);
```

`relationship` values: `depends_on` | `calls_api` | `reads_from` | `writes_to` | `publishes_to` | `subscribes_to` | `authenticates_with`

`confidence` values: `high` | `medium` | `low`

---

### `analysis_cache`

Raw Claude analysis output, keyed by `(repo_id, file_hash)` to avoid redundant API calls across scans.

```sql
CREATE TABLE analysis_cache (
  repo_id         INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  file_hash       TEXT    NOT NULL,
  analysis_result TEXT    NOT NULL,
  timestamp       TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (repo_id, file_hash)
);
```
