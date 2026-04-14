# beautiful

An AI-powered application mapping tool that scans your repositories, discovers service integrations, and renders them as an interactive dependency graph in your browser.

## Quick Start

```bash
# Install dependencies
npm install

# Build the CLI and web UI
npm run build

# Scan a repository
beautiful scan /path/to/your/repo
```

The browser opens automatically at `http://localhost:3000` when a scan completes.

## Commands

| Command | Description | Key Flags |
|---|---|---|
| `scan <path>` | Scan a repository for integrations | `--skip-claude`, `--port <n>`, `--no-open` |
| `explore <name-or-id>` | Explore a discovered integration by name or ID | `--skip-claude` |
| `serve` | Start the web server without scanning | `--port <n>` |
| `export` | Export the graph to a JSON file | `-o, --output <file>`, `-f, --format <format>` |

```bash
# Examples
beautiful scan ./my-api --skip-claude       # Static analysis only (no Claude API key needed)
beautiful scan ./my-api --port 8080         # Use a custom port
beautiful explore postgres                  # Look up an integration by name
beautiful explore 42                        # Look up an integration by ID
beautiful serve --port 4000                 # Serve the last scan result
beautiful export -o graph.json              # Export graph data to JSON
```

## How It Works

```mermaid
flowchart LR
    A[beautiful scan] --> B[Static Analysis\n9 parsers]
    B --> C[Claude Code\ndeep analysis]
    C --> D[Merge & deduplicate]
    D --> E[(SQLite)]
    E --> F[WebSocket\nbroadcast]
    F --> G[Web UI\nForce Graph]
```

## Features

- **9 static parsers** — package.json, pom.xml, requirements.txt, go.mod, Cargo.toml, .env files, Dockerfile, docker-compose.yml, CI configs
- **Claude Code deep analysis** — semantic understanding of how integrations are actually used
- **Interactive force-directed graph** — pan, zoom, click nodes to inspect details
- **Database ERD view** — visualise relational schemas discovered in the repo
- **API endpoint browser** — list HTTP routes and their inferred dependencies
- **Real-time updates** — scan progress streamed to the browser over WebSocket
- **SQLite persistence** — results survive restarts and accumulate across multiple scans
- **JSON export** — snapshot the graph for use in other tools or CI pipelines

## Tech Stack

| Layer | Technology |
|---|---|
| CLI | Node.js + Commander.js + TypeScript |
| Static analysis | Custom parsers (fast-xml-parser, toml, yaml, dotenv) |
| AI analysis | Claude Code SDK |
| Persistence | better-sqlite3 |
| Web server | Node.js HTTP + ws (WebSocket) |
| Web UI | React + D3 force graph + React Flow ERD |
| Build | tsc + Vite |
| Tests | Vitest (unit/integration) + Playwright (e2e) |

## Documentation

- [Architecture](docs/architecture.md) — system design, all mermaid diagrams, layer-by-layer explanation
- [Getting Started](docs/getting-started.md) — step-by-step walkthrough
- [API Reference](docs/api-reference.md) — CLI flags, WebSocket protocol, database schema
- [Contributing](CONTRIBUTING.md) — development setup, adding parsers, running tests
