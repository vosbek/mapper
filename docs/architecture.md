# Architecture

`beautiful` is a three-layer application: a Node.js CLI that runs analysis, a SQLite database that persists results, and a React web UI that visualises the graph in real time over WebSocket.

---

## Diagram 1 — System Architecture

```mermaid
graph TB
    subgraph CLI["CLI Orchestrator (Commander.js)"]
        SCAN[scan command]
        EXPLORE[explore command]
        SERVE[serve command]
        EXPORT[export command]
    end

    subgraph ANALYSIS["Analysis Engine"]
        STATIC[Static Analyzers\n9 parsers]
        CLAUDE[Claude Code\ndeep analysis]
        PIPELINE[Pipeline\nmerge & deduplicate]
        STATIC --> PIPELINE
        CLAUDE --> PIPELINE
    end

    subgraph WEB["Web Visualization"]
        GRAPH[EcosystemGraph\nD3 force graph]
        DETAIL[RepoDetailPanel]
        ERD[DatabaseERD\nReact Flow]
        API[ApiEndpoints]
        GRAPH --> DETAIL
        DETAIL --> ERD
        DETAIL --> API
    end

    subgraph STORAGE["Storage"]
        DB[(SQLite\nbeautiful.db)]
    end

    SCAN --> ANALYSIS
    PIPELINE --> DB
    DB --> EXPORT
    DB --> SERVE
    SERVE -->|HTTP + WebSocket| WEB
    SCAN -->|WebSocket broadcast| WEB
```

---

## Diagram 2 — Analysis Pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant CLI as CLI (scan)
    participant SA as Static Analyzers
    participant CC as Claude Code
    participant PL as Pipeline (merge)
    participant DB as SQLite
    participant WS as WebSocket

    U->>CLI: beautiful scan <path>
    CLI->>WS: scan:started
    CLI->>SA: runStaticAnalysis(repoPath)
    SA-->>CLI: DiscoveredIntegration[]
    CLI->>WS: scan:progress "Static analysis found N integrations"
    CLI->>CC: runClaudeAnalysis(repoPath, staticResults)
    CC-->>CLI: DiscoveredIntegration[] (enriched)
    CLI->>WS: scan:progress "Claude analysis found N integrations"
    CLI->>PL: mergeIntegrations(static, claude)
    PL-->>CLI: merged DiscoveredIntegration[]
    CLI->>DB: createIntegration() + createConnection() for each
    CLI->>DB: updateScanStatus('completed')
    CLI->>DB: buildGraphData()
    DB-->>CLI: GraphData
    CLI->>WS: graph:update (full graph)
    CLI->>WS: scan:completed
```

---

## Diagram 3 — User Interaction Flow

```mermaid
stateDiagram-v2
    [*] --> Idle

    Idle --> Scanning : beautiful scan <path>
    Scanning --> EcosystemView : scan:completed

    EcosystemView --> RepoDetail : click repo node
    EcosystemView --> Scanning : scan another repo

    RepoDetail --> DatabaseERD : click database integration
    RepoDetail --> ApiEndpoints : click api integration
    RepoDetail --> EcosystemView : back

    DatabaseERD --> RepoDetail : back
    ApiEndpoints --> RepoDetail : back

    Idle --> EcosystemView : beautiful serve (existing data)
    Idle --> Exporting : beautiful export
    Exporting --> [*]
```

---

## Diagram 4 — Data Model ERD

```mermaid
erDiagram
    repos {
        INTEGER id PK
        TEXT name
        TEXT path
        TEXT url
        TEXT last_scanned
        TEXT scan_status
        TEXT metadata
    }

    integrations {
        INTEGER id PK
        INTEGER repo_id FK
        TEXT name
        TEXT type
        TEXT version
        TEXT summary
        TEXT usage_description
        TEXT status
        TEXT metadata
        TEXT source_locations
    }

    connections {
        INTEGER id PK
        INTEGER source_repo_id FK
        INTEGER target_integration_id FK
        INTEGER target_repo_id FK
        TEXT relationship
        TEXT confidence
        TEXT evidence
    }

    analysis_cache {
        INTEGER repo_id FK
        TEXT file_hash
        TEXT analysis_result
        TEXT timestamp
    }

    repos ||--o{ integrations : "has"
    repos ||--o{ connections : "source of"
    repos ||--o{ connections : "target of"
    integrations ||--o{ connections : "target of"
    repos ||--o{ analysis_cache : "cached by"
```

---

## Diagram 5 — WebSocket Protocol

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server (ws)

    B->>S: WebSocket connect (ws://localhost:3000)
    S-->>B: graph:update (current full GraphData)

    Note over S,B: Scan begins (another terminal or same session)

    S-->>B: scan:started { repoName }
    S-->>B: scan:progress { message: "Running static analysis..." }
    S-->>B: scan:progress { message: "Static analysis found N integrations" }
    S-->>B: scan:progress { message: "Running Claude analysis..." }
    S-->>B: scan:progress { message: "Claude analysis found N integrations" }
    S-->>B: scan:progress { message: "Merged into N total integrations" }
    S-->>B: graph:update (updated full GraphData)
    S-->>B: scan:completed { repoName }

    Note over S,B: On error

    S-->>B: scan:error { error: "message" }
```

---

## Layer Descriptions

### CLI Orchestrator

Entry point at `src/cli/index.ts`, built with [Commander.js](https://github.com/tj/commander.js). Four commands:

- **scan** — resolves the repo path, starts the HTTP/WebSocket server, triggers the analysis pipeline, writes results to SQLite, and broadcasts progress over WebSocket.
- **explore** — looks up a named or ID-identified integration in the database and prints a summary to stdout.
- **serve** — starts the HTTP/WebSocket server on top of the existing database without running a new scan. Useful for revisiting previous results.
- **export** — reads the current graph from the database and serialises it to JSON.

### Analysis Engine

Located under `src/analysis/`. The pipeline (`pipeline.ts`) runs two stages in sequence and merges the results.

**Static analysis** (`static/`) runs 9 file-based parsers in parallel:

| Parser | File(s) |
|---|---|
| `parsePackageJson` | `package.json` |
| `parsePomXml` | `pom.xml` |
| `parseRequirementsTxt` | `requirements.txt` |
| `parseGoMod` | `go.mod` |
| `parseCargoToml` | `Cargo.toml` |
| `parseEnvFile` | `.env`, `.env.*` |
| `parseDockerfile` | `Dockerfile` |
| `parseDockerCompose` | `docker-compose.yml` |
| `parseCiConfig` | `.github/workflows/*.yml`, `.gitlab-ci.yml`, etc. |

Each parser returns `DiscoveredIntegration[]`. Duplicates (same `type:name`) are deduplicated, keeping the highest-confidence result and merging source locations.

**Claude Code analysis** (`claude/`) feeds the static results plus the repo path to the Claude API. Claude enriches existing integrations with prose summaries and usage descriptions, and may discover additional integrations that static parsing missed.

**Merging** — the pipeline combines both result sets using the same deduplication key (`type:name`). Claude's richer descriptions win for summary/usageDescription fields; confidence is upgraded if Claude's result is higher.

### Storage

A single SQLite file (`beautiful.db` in the process working directory) managed by [better-sqlite3](https://github.com/WiseLibs/better-sqlite3). Four tables:

- `repos` — one row per scanned repository
- `integrations` — every integration discovered for a repo (dependencies, APIs, databases, etc.)
- `connections` — edges between a source repo and a target integration or target repo
- `analysis_cache` — stores raw Claude analysis output keyed by `(repo_id, file_hash)` to avoid redundant API calls

### Web Visualization

A Vite + React SPA served as static files by the CLI's built-in HTTP server.

- **EcosystemGraph** — D3 force-directed graph. Nodes are repos (blue) and integrations (coloured by type). Edges are connections. Click a repo node to open the detail panel.
- **RepoDetailPanel** — shows repo metadata, scan status, and a list of `IntegrationCard` components for each discovered integration. Clicking a database card opens `DatabaseERD`; clicking an API card opens `ApiEndpoints`.
- **DatabaseERD** — React Flow diagram rendering table schemas extracted from the repo's database integrations.
- **ApiEndpoints** — tabular view of HTTP routes and their inferred relationships.

The `useWebSocket` hook maintains the WebSocket connection and dispatches incoming messages to React state. A reconnect loop retries on disconnect.

### WebSocket Transport

The server (`src/cli/server.ts`) wraps Node's `http.Server` and `ws.WebSocketServer`. All connected clients receive the same broadcast. On initial connection, the server sends the current `graph:update` snapshot so late-joining browsers always have the latest state.

Message types are defined as a discriminated union in `src/types.ts`:

```typescript
type WSMessage =
  | { type: 'graph:update'; data: GraphData }
  | { type: 'scan:started'; repoName: string }
  | { type: 'scan:progress'; message: string }
  | { type: 'scan:completed'; repoName: string }
  | { type: 'scan:error'; error: string };
```
