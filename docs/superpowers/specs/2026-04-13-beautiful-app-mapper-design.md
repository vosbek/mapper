# Beautiful — AI-Powered Application Mapping Tool

## Overview

Beautiful is a CLI + web UI tool that maps how applications connect to each other. Point it at a repo, and it discovers every integration — dependencies, APIs, databases, services, shared resources — using a combination of static analysis and Claude Code. You explore the graph interactively, picking which connections to follow. The map grows as you go, producing a rich, multi-layered visualization of your entire application ecosystem.

## Problem

Engineering teams rarely have an accurate, up-to-date picture of how their systems connect. Architecture diagrams go stale. Tribal knowledge lives in people's heads. When something breaks, you're tracing connections manually. When onboarding, you're guessing.

Beautiful solves this by reading the code directly — the one source of truth that's always current.

## Core Concepts

### The Primary Unit Is the Repo

Everything is viewed at the repo level. A repo is the central node. When analyzed, it reveals all its integrations grouped by type. Files are referenced as *locations* within a repo, not as first-class nodes.

### Human-in-the-Loop Exploration

The tool does not try to crawl the entire world automatically. You start with one repo, see what it connects to, and choose which threads to pull. This keeps the analysis accurate and the graph meaningful.

### Two-Mode Analysis

- **Static analysis** (fast, high confidence): package.json/pom.xml/requirements.txt dependencies, import statements, config files, environment variables, Dockerfiles, CI configs, connection strings.
- **Claude Code** (deep, contextual): understands how integrations are actually used, identifies API call patterns, infers service relationships from code context, generates plain-English summaries.

Static analysis runs first and feeds context to Claude Code, making the deep analysis faster and more focused.

## Architecture

Three layers plus persistence:

### 1. CLI Orchestrator

The entry point and workflow engine.

**Commands:**
- `beautiful scan <path>` — analyze a local repo, discover its integrations. Automatically starts the web UI server and opens the browser.
- `beautiful explore <name-or-id>` — analyze a discovered but unmapped connection (looks up by name, errors if ambiguous)
- `beautiful serve` — start the web visualization UI on its own (for viewing a previously built graph)
- `beautiful export` — export the graph as JSON, SVG, or PNG

**Responsibilities:**
- Drive the analysis pipeline (static → Claude Code)
- Resolve discovered integrations (install npm packages to read their metadata, clone repos, locate local paths)
- Manage the SQLite database
- Serve the web UI and push updates via WebSocket

### 2. Analysis Engine

Two sub-systems that work together:

**Static Analyzer:**
- Parses package manifests (package.json, pom.xml, requirements.txt, go.mod, Cargo.toml, etc.)
- Scans for import/require statements
- Reads config files (.env, docker-compose.yml, CI configs, terraform files)
- Extracts connection strings, API base URLs, service hostnames
- Outputs structured JSON: a list of discovered integrations with type, name, version, and source location

**Claude Code Analyzer:**
- Receives the repo path and static analysis results as context
- Reads the codebase to understand integration semantics: what endpoints are called, what tables are queried, what events are published
- Produces rich summaries for each integration: what it is, why it's used, how it's used
- Identifies integrations that static analysis missed (e.g., dynamically constructed API calls, convention-based service discovery)

### 3. Web Visualization

A React application with three layers of zoom:

**Ecosystem View (default):**
- Force-directed graph showing repos, databases, services, APIs as nodes
- Edges show connection type (depends_on, calls_api, reads_from, etc.)
- Color-coded by node type
- Nodes show exploration status: analyzed (solid), discovered (outline), unmapped (dashed)
- Built with D3.js force simulation or a similar graph library

**Repo Detail View (click a repo node):**
- Side panel showing all integrations grouped by category:
  - Dependencies (npm, Maven, pip, etc.)
  - APIs (REST/GraphQL endpoints called or exposed)
  - Databases (with schema drill-down)
  - Services (internal microservices)
  - Shared resources (S3, queues, file systems)
  - Auth/Identity (OAuth, SSO, API keys)
- Each integration shows: name, how it's used (summary), where in the repo it lives, confidence level

**Deep Drill-Down (click specific integration types):**
- **Database nodes** → ChartDB-style ERD view showing tables, columns, relationships. Built with React Flow.
- **API nodes** → endpoint list with methods, paths, request/response shapes
- **Service nodes** → if the source repo is available, link to explore it

**Real-time Updates:**
- WebSocket connection from CLI → browser
- Graph animates as new nodes and edges are discovered during analysis
- Smooth transitions when the graph grows

### 4. SQLite Database

Zero-config persistence. Stores:

**`repos` table:**
- id, name, path, url, last_scanned, scan_status
- metadata (JSON): language, framework, description

**`integrations` table:**
- id, repo_id, name, type (dependency | api | database | service | queue | storage | auth)
- version, summary, usage_description
- status (discovered | analyzed | unmapped)
- metadata (JSON): endpoints, tables, config keys — flexible per type
- source_locations (JSON): array of {file, line} references within the repo

**`connections` table:**
- source_repo_id → target_integration_id (or target_repo_id for repo-to-repo)
- relationship (depends_on | calls_api | reads_from | writes_to | publishes_to | subscribes_to | authenticates_with)
- confidence (high | medium | low)
- evidence (JSON): what static/AI analysis found

**`analysis_cache` table:**
- repo_id, file_hash, analysis_result, timestamp
- Prevents re-scanning unchanged repos

## Tech Stack

- **Language:** TypeScript throughout
- **CLI:** Node.js with Commander.js
- **Web UI:** React + Vite
- **Graph rendering:** D3.js force simulation for ecosystem view
- **Schema diagrams:** React Flow for database ERD drill-down (inspired by ChartDB)
- **Database:** SQLite via better-sqlite3
- **Real-time:** WebSocket (ws library on server, native WebSocket in browser)
- **AI Analysis:** Claude Code (invoked as headless subprocess via `claude --print` or Claude SDK; receives repo path + static analysis JSON as context, returns structured JSON of discovered integrations)
- **Static Analysis:** Custom parsers per manifest type + AST-based import scanning (ts-morph for TS/JS)

## User Flow

1. User runs `beautiful scan ./my-app`
2. Static analyzer reads package.json, configs, imports → finds 15 integrations
3. Claude Code reads the codebase with static results as context → enriches with usage details, finds 5 more integrations, generates summaries
4. Results stored in SQLite. CLI prints a summary.
5. Browser opens to `localhost:3000` — single node with 20 connections radiating out
6. User clicks the "payments-service" node (status: discovered/unmapped)
7. User runs `beautiful explore payments-service` (or clicks "Explore" in the UI)
8. CLI clones or locates the repo → runs the same analysis pipeline
9. Graph grows in real-time in the browser — new nodes animate in
10. User clicks the PostgreSQL node → drill-down shows table schema as an ERD
11. Repeat until the ecosystem is mapped

## Testing Strategy

### Unit Tests
- Static analyzer parsers: each manifest type (package.json, pom.xml, requirements.txt, go.mod, etc.) with real-world fixture files
- Database layer: CRUD operations on repos, integrations, connections, cache
- Graph data transformations: node/edge building, grouping by type, confidence scoring
- CLI command parsing and argument validation

### Integration Tests
- Static analysis → Claude Code pipeline: verify handoff and structured output
- WebSocket: CLI pushes updates, web UI receives and renders
- Database round-trips: scan → store → serve → display consistency
- Analysis cache: verify unchanged repos skip re-analysis

### End-to-End Tests
- Full scan workflow: point at a fixture repo → verify graph in browser contains expected nodes and edges
- Explore workflow: scan → discover integration → explore it → verify graph grows
- Drill-down views: database node → ERD renders correctly, API node → endpoints listed
- Multi-repo mapping: scan two connected repos → verify repo-to-repo edges
- Use Playwright for browser-based E2E tests against the web UI

### Test Fixtures
- Curated sample repos covering: Node.js, Python, Java, Go
- Each fixture has known integrations (specific APIs, databases, libraries) for assertion
- Include edge cases: monorepos, repos with no integrations, repos with only config-based integrations

## Documentation

### Mermaid Diagrams
- **Architecture overview:** all three layers + data flow between them
- **Analysis pipeline:** static analysis → Claude Code → structured output → SQLite
- **User interaction flow:** scan → explore → drill-down state machine
- **Data model ERD:** repos, integrations, connections, analysis_cache relationships
- **WebSocket protocol:** message types and sequences between CLI and web UI

### Developer Documentation
- README.md: quick start, installation, usage examples
- CONTRIBUTING.md: how to add a new manifest parser, how to add a new integration type
- Architecture guide: how the layers connect, where to find what
- API reference: CLI commands, WebSocket message format, database schema

### User Documentation
- Getting started guide with walkthrough
- Command reference with examples
- FAQ / troubleshooting

## What Makes This a Hackathon Winner

- **Instant wow:** judges paste their own repo and watch the graph grow
- **Technically deep:** static analysis + AI + real-time graph rendering + schema visualization
- **Genuinely useful:** every engineering team needs this, none have it
- **Beautiful:** the graph visualization IS the product
- **Novel:** using Claude Code as an analysis engine (not just a chatbot) is a fresh pattern
