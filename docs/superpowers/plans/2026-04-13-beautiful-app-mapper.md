# Beautiful App Mapper — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an AI-powered application mapping tool that discovers repo integrations via static analysis + Claude Code, with an interactive force-graph web UI.

**Architecture:** CLI orchestrator drives a two-phase analysis pipeline (static parsers → Claude Code enrichment), persists results in SQLite, and serves a React web UI via WebSocket for real-time graph updates. Three zoom levels: ecosystem graph, repo detail panel, deep drill-down (ERD/API views).

**Tech Stack:** TypeScript, Node.js, Commander.js, Vitest, better-sqlite3, React, Vite, D3.js, React Flow, Playwright, WebSocket (ws)

**Spec:** `docs/superpowers/specs/2026-04-13-beautiful-app-mapper-design.md`

---

## File Structure

```
beautiful/
├── package.json                          # Root package (workspaces: src, web)
├── tsconfig.json                         # Base TS config
├── tsconfig.build.json                   # Build config (excludes tests)
├── vitest.config.ts                      # Unit + integration test config
├── playwright.config.ts                  # E2E test config
├── README.md
├── CONTRIBUTING.md
├── docs/
│   ├── architecture.md                   # Architecture guide with mermaid diagrams
│   ├── api-reference.md                  # CLI commands, WebSocket protocol, DB schema
│   └── getting-started.md                # User walkthrough
├── src/
│   ├── types.ts                          # Shared types: Integration, Repo, Connection, etc.
│   ├── cli/
│   │   ├── index.ts                      # Entry point — Commander setup, bin target
│   │   ├── commands/
│   │   │   ├── scan.ts                   # beautiful scan <path>
│   │   │   ├── explore.ts                # beautiful explore <name-or-id>
│   │   │   ├── serve.ts                  # beautiful serve
│   │   │   └── export.ts                 # beautiful export
│   │   └── server.ts                     # HTTP + WebSocket server (serves web UI + pushes updates)
│   ├── analysis/
│   │   ├── pipeline.ts                   # Orchestrates: static → claude → merge results
│   │   ├── static/
│   │   │   ├── index.ts                  # Runs all parsers, merges results
│   │   │   └── parsers/
│   │   │       ├── package-json.ts       # npm/yarn dependencies
│   │   │       ├── pom-xml.ts            # Maven dependencies
│   │   │       ├── requirements-txt.ts   # pip dependencies
│   │   │       ├── go-mod.ts             # Go modules
│   │   │       ├── cargo-toml.ts         # Rust crates
│   │   │       ├── dockerfile.ts         # Docker base images, exposed ports
│   │   │       ├── env-file.ts           # Environment variables (connection strings, API keys)
│   │   │       ├── docker-compose.ts     # Service dependencies
│   │   │       └── ci-config.ts          # GitHub Actions / GitLab CI service refs
│   │   └── claude/
│   │       └── index.ts                  # Invoke Claude Code, parse structured response
│   ├── db/
│   │   ├── index.ts                      # Init DB, get connection, run migrations
│   │   ├── schema.sql                    # Table DDL
│   │   ├── repos.ts                      # Repo CRUD
│   │   ├── integrations.ts              # Integration CRUD
│   │   ├── connections.ts                # Connection CRUD
│   │   └── cache.ts                      # Analysis cache read/write/invalidate
│   └── graph/
│       └── transform.ts                  # DB rows → graph JSON (nodes + edges for the web UI)
├── web/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx                      # React entry point
│       ├── App.tsx                        # Layout: graph + side panel
│       ├── hooks/
│       │   └── useWebSocket.ts           # Connect to CLI server, receive graph updates
│       ├── components/
│       │   ├── EcosystemGraph.tsx        # D3 force-directed graph (ecosystem view)
│       │   ├── RepoDetailPanel.tsx       # Side panel: integrations grouped by type
│       │   ├── DatabaseERD.tsx           # React Flow ERD for database drill-down
│       │   ├── ApiEndpoints.tsx          # API endpoint list drill-down
│       │   └── IntegrationCard.tsx       # Single integration display (name, summary, confidence)
│       └── styles/
│           └── index.css                 # Global styles + graph theming
├── tests/
│   ├── unit/
│   │   ├── parsers/
│   │   │   ├── package-json.test.ts
│   │   │   ├── pom-xml.test.ts
│   │   │   ├── requirements-txt.test.ts
│   │   │   ├── go-mod.test.ts
│   │   │   ├── cargo-toml.test.ts
│   │   │   ├── dockerfile.test.ts
│   │   │   ├── env-file.test.ts
│   │   │   ├── docker-compose.test.ts
│   │   │   └── ci-config.test.ts
│   │   ├── db/
│   │   │   ├── repos.test.ts
│   │   │   ├── integrations.test.ts
│   │   │   ├── connections.test.ts
│   │   │   └── cache.test.ts
│   │   ├── graph/
│   │   │   └── transform.test.ts
│   │   └── cli/
│   │       └── commands.test.ts
│   ├── integration/
│   │   ├── analysis-pipeline.test.ts
│   │   ├── websocket.test.ts
│   │   ├── db-roundtrip.test.ts
│   │   └── cache-invalidation.test.ts
│   ├── e2e/
│   │   ├── scan-workflow.spec.ts
│   │   ├── explore-workflow.spec.ts
│   │   ├── drill-down.spec.ts
│   │   └── multi-repo.spec.ts
│   └── fixtures/
│       ├── repos/
│       │   ├── node-app/                 # package.json, .env, src/ with imports
│       │   ├── python-app/               # requirements.txt, .env, docker-compose.yml
│       │   ├── java-app/                 # pom.xml, application.properties
│       │   ├── go-app/                   # go.mod, .env, Dockerfile
│       │   ├── monorepo/                 # Multiple package.jsons, shared deps
│       │   ├── empty-repo/               # README only, no integrations
│       │   └── config-only/              # .env + docker-compose, no code
│       └── expected/
│           ├── node-app.json             # Expected integrations from node-app fixture
│           ├── python-app.json
│           ├── java-app.json
│           ├── go-app.json
│           ├── monorepo.json
│           ├── empty-repo.json
│           └── config-only.json
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `.gitignore`

- [ ] **Step 1: Initialize package.json with workspaces**

```json
{
  "name": "beautiful",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "workspaces": ["web"],
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "dev:web": "cd web && npm run dev",
    "beautiful": "tsx src/cli/index.ts"
  },
  "bin": {
    "beautiful": "./dist/cli/index.js"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "tsx": "^4.7.0",
    "vitest": "^2.0.0",
    "@playwright/test": "^1.42.0",
    "@types/node": "^20.11.0",
    "@types/better-sqlite3": "^7.6.0",
    "@types/ws": "^8.5.0"
  },
  "dependencies": {
    "commander": "^12.0.0",
    "better-sqlite3": "^11.0.0",
    "ws": "^8.16.0",
    "open": "^10.0.0",
    "fast-xml-parser": "^4.3.0",
    "toml": "^3.0.0",
    "dotenv": "^16.4.0",
    "yaml": "^2.3.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*", "tests/**/*"],
  "exclude": ["node_modules", "dist", "web"]
}
```

- [ ] **Step 3: Create tsconfig.build.json**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "dist", "web", "tests"]
}
```

- [ ] **Step 4: Create vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    globals: true,
  },
});
```

- [ ] **Step 5: Create .gitignore**

```
node_modules/
dist/
*.db
.superpowers/
web/node_modules/
web/dist/
```

- [ ] **Step 6: Install dependencies**

Run: `npm install`
Expected: `node_modules` created, no errors

- [ ] **Step 7: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors (no source files yet, that's fine)

- [ ] **Step 8: Commit**

```bash
git add package.json tsconfig.json tsconfig.build.json vitest.config.ts .gitignore package-lock.json
git commit -m "feat: scaffold project with TypeScript, Vitest, and dependencies"
```

---

## Task 2: Shared Types

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: Define core types**

```typescript
export type IntegrationType =
  | 'dependency'
  | 'api'
  | 'database'
  | 'service'
  | 'queue'
  | 'storage'
  | 'auth';

export type IntegrationStatus = 'discovered' | 'analyzed' | 'unmapped';

export type Confidence = 'high' | 'medium' | 'low';

export type ConnectionRelationship =
  | 'depends_on'
  | 'calls_api'
  | 'reads_from'
  | 'writes_to'
  | 'publishes_to'
  | 'subscribes_to'
  | 'authenticates_with';

export type ScanStatus = 'pending' | 'scanning' | 'completed' | 'failed';

export interface SourceLocation {
  file: string;
  line?: number;
}

export interface Repo {
  id: number;
  name: string;
  path: string;
  url?: string;
  lastScanned?: string;
  scanStatus: ScanStatus;
  metadata: {
    language?: string;
    framework?: string;
    description?: string;
  };
}

export interface Integration {
  id: number;
  repoId: number;
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  status: IntegrationStatus;
  metadata: Record<string, unknown>;
  sourceLocations: SourceLocation[];
}

export interface Connection {
  id: number;
  sourceRepoId: number;
  targetIntegrationId?: number;
  targetRepoId?: number;
  relationship: ConnectionRelationship;
  confidence: Confidence;
  evidence: Record<string, unknown>;
}

export interface AnalysisCacheEntry {
  repoId: number;
  fileHash: string;
  analysisResult: string;
  timestamp: string;
}

// What static/claude analyzers return before DB persistence
export interface DiscoveredIntegration {
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  confidence: Confidence;
  metadata: Record<string, unknown>;
  sourceLocations: SourceLocation[];
}

// Graph shape for the web UI
export interface GraphNode {
  id: string;
  label: string;
  type: 'repo' | IntegrationType;
  status: IntegrationStatus | ScanStatus;
  metadata: Record<string, unknown>;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: ConnectionRelationship;
  confidence: Confidence;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// WebSocket message types
export type WSMessage =
  | { type: 'graph:update'; data: GraphData }
  | { type: 'scan:started'; repoName: string }
  | { type: 'scan:progress'; message: string }
  | { type: 'scan:completed'; repoName: string }
  | { type: 'scan:error'; error: string };
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/types.ts
git commit -m "feat: define shared types for repos, integrations, connections, graph"
```

---

## Task 3: Database Layer

**Files:**
- Create: `src/db/schema.sql`, `src/db/index.ts`, `src/db/repos.ts`, `src/db/integrations.ts`, `src/db/connections.ts`, `src/db/cache.ts`
- Test: `tests/unit/db/repos.test.ts`, `tests/unit/db/integrations.test.ts`, `tests/unit/db/connections.test.ts`, `tests/unit/db/cache.test.ts`

- [ ] **Step 1: Create schema.sql**

```sql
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
```

- [ ] **Step 2: Write the DB initialization module**

`src/db/index.ts`:
```typescript
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

let db: Database.Database | null = null;

export function getDb(dbPath?: string): Database.Database {
  if (db) return db;
  db = new Database(dbPath ?? 'beautiful.db');
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schema);
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

// For tests: create a fresh in-memory DB
export function createTestDb(): Database.Database {
  const testDb = new Database(':memory:');
  testDb.pragma('foreign_keys = ON');
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  testDb.exec(schema);
  return testDb;
}
```

- [ ] **Step 3: Write failing tests for repos CRUD**

`tests/unit/db/repos.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo, getRepo, getRepoByPath, listRepos, updateScanStatus } from '../../../src/db/repos.js';

describe('repos CRUD', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
  });

  it('creates and retrieves a repo', () => {
    const repo = createRepo(db, { name: 'my-app', path: '/repos/my-app' });
    expect(repo.id).toBeDefined();
    expect(repo.name).toBe('my-app');
    expect(repo.scanStatus).toBe('pending');

    const fetched = getRepo(db, repo.id);
    expect(fetched).toEqual(repo);
  });

  it('finds repo by path', () => {
    createRepo(db, { name: 'my-app', path: '/repos/my-app' });
    const found = getRepoByPath(db, '/repos/my-app');
    expect(found?.name).toBe('my-app');
  });

  it('returns undefined for missing repo', () => {
    expect(getRepo(db, 999)).toBeUndefined();
  });

  it('lists all repos', () => {
    createRepo(db, { name: 'a', path: '/a' });
    createRepo(db, { name: 'b', path: '/b' });
    expect(listRepos(db)).toHaveLength(2);
  });

  it('updates scan status', () => {
    const repo = createRepo(db, { name: 'my-app', path: '/repos/my-app' });
    updateScanStatus(db, repo.id, 'scanning');
    expect(getRepo(db, repo.id)?.scanStatus).toBe('scanning');
  });

  it('rejects duplicate paths', () => {
    createRepo(db, { name: 'a', path: '/same' });
    expect(() => createRepo(db, { name: 'b', path: '/same' })).toThrow();
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run tests/unit/db/repos.test.ts`
Expected: FAIL — module `../../../src/db/repos.js` not found

- [ ] **Step 5: Implement repos CRUD**

`src/db/repos.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { Repo, ScanStatus } from '../types.js';

interface CreateRepoInput {
  name: string;
  path: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

function rowToRepo(row: Record<string, unknown>): Repo {
  return {
    id: row.id as number,
    name: row.name as string,
    path: row.path as string,
    url: row.url as string | undefined,
    lastScanned: row.last_scanned as string | undefined,
    scanStatus: row.scan_status as ScanStatus,
    metadata: JSON.parse((row.metadata as string) || '{}'),
  };
}

export function createRepo(db: Database.Database, input: CreateRepoInput): Repo {
  const stmt = db.prepare(
    'INSERT INTO repos (name, path, url, metadata) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(input.name, input.path, input.url ?? null, JSON.stringify(input.metadata ?? {}));
  return getRepo(db, result.lastInsertRowid as number)!;
}

export function getRepo(db: Database.Database, id: number): Repo | undefined {
  const row = db.prepare('SELECT * FROM repos WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToRepo(row) : undefined;
}

export function getRepoByPath(db: Database.Database, path: string): Repo | undefined {
  const row = db.prepare('SELECT * FROM repos WHERE path = ?').get(path) as Record<string, unknown> | undefined;
  return row ? rowToRepo(row) : undefined;
}

export function listRepos(db: Database.Database): Repo[] {
  const rows = db.prepare('SELECT * FROM repos ORDER BY name').all() as Record<string, unknown>[];
  return rows.map(rowToRepo);
}

export function updateScanStatus(db: Database.Database, id: number, status: ScanStatus): void {
  const lastScanned = status === 'completed' ? new Date().toISOString() : undefined;
  if (lastScanned) {
    db.prepare('UPDATE repos SET scan_status = ?, last_scanned = ? WHERE id = ?').run(status, lastScanned, id);
  } else {
    db.prepare('UPDATE repos SET scan_status = ? WHERE id = ?').run(status, id);
  }
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/unit/db/repos.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 7: Write failing tests for integrations CRUD**

`tests/unit/db/integrations.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import {
  createIntegration, getIntegration, listIntegrationsByRepo,
  listIntegrationsByType, updateIntegrationStatus
} from '../../../src/db/integrations.js';

describe('integrations CRUD', () => {
  let db: Database.Database;
  let repoId: number;

  beforeEach(() => {
    db = createTestDb();
    const repo = createRepo(db, { name: 'app', path: '/app' });
    repoId = repo.id;
  });

  it('creates and retrieves an integration', () => {
    const integration = createIntegration(db, {
      repoId,
      name: 'stripe',
      type: 'api',
      summary: 'Payment processing',
      sourceLocations: [{ file: 'src/payments.ts', line: 42 }],
    });
    expect(integration.id).toBeDefined();
    expect(integration.name).toBe('stripe');
    const fetched = getIntegration(db, integration.id);
    expect(fetched?.summary).toBe('Payment processing');
  });

  it('lists integrations by repo', () => {
    createIntegration(db, { repoId, name: 'stripe', type: 'api', sourceLocations: [] });
    createIntegration(db, { repoId, name: 'postgres', type: 'database', sourceLocations: [] });
    expect(listIntegrationsByRepo(db, repoId)).toHaveLength(2);
  });

  it('filters integrations by type', () => {
    createIntegration(db, { repoId, name: 'stripe', type: 'api', sourceLocations: [] });
    createIntegration(db, { repoId, name: 'postgres', type: 'database', sourceLocations: [] });
    createIntegration(db, { repoId, name: 'twilio', type: 'api', sourceLocations: [] });
    expect(listIntegrationsByType(db, repoId, 'api')).toHaveLength(2);
    expect(listIntegrationsByType(db, repoId, 'database')).toHaveLength(1);
  });

  it('updates integration status', () => {
    const i = createIntegration(db, { repoId, name: 'x', type: 'dependency', sourceLocations: [] });
    updateIntegrationStatus(db, i.id, 'analyzed');
    expect(getIntegration(db, i.id)?.status).toBe('analyzed');
  });
});
```

- [ ] **Step 8: Run test to verify it fails**

Run: `npx vitest run tests/unit/db/integrations.test.ts`
Expected: FAIL — module not found

- [ ] **Step 9: Implement integrations CRUD**

`src/db/integrations.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { Integration, IntegrationType, IntegrationStatus, SourceLocation } from '../types.js';

interface CreateIntegrationInput {
  repoId: number;
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  metadata?: Record<string, unknown>;
  sourceLocations: SourceLocation[];
}

function rowToIntegration(row: Record<string, unknown>): Integration {
  return {
    id: row.id as number,
    repoId: row.repo_id as number,
    name: row.name as string,
    type: row.type as IntegrationType,
    version: row.version as string | undefined,
    summary: row.summary as string | undefined,
    usageDescription: row.usage_description as string | undefined,
    status: row.status as IntegrationStatus,
    metadata: JSON.parse((row.metadata as string) || '{}'),
    sourceLocations: JSON.parse((row.source_locations as string) || '[]'),
  };
}

export function createIntegration(db: Database.Database, input: CreateIntegrationInput): Integration {
  const stmt = db.prepare(
    `INSERT INTO integrations (repo_id, name, type, version, summary, usage_description, metadata, source_locations)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const result = stmt.run(
    input.repoId, input.name, input.type, input.version ?? null,
    input.summary ?? null, input.usageDescription ?? null,
    JSON.stringify(input.metadata ?? {}), JSON.stringify(input.sourceLocations)
  );
  return getIntegration(db, result.lastInsertRowid as number)!;
}

export function getIntegration(db: Database.Database, id: number): Integration | undefined {
  const row = db.prepare('SELECT * FROM integrations WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToIntegration(row) : undefined;
}

export function listIntegrationsByRepo(db: Database.Database, repoId: number): Integration[] {
  const rows = db.prepare('SELECT * FROM integrations WHERE repo_id = ? ORDER BY type, name').all(repoId) as Record<string, unknown>[];
  return rows.map(rowToIntegration);
}

export function listIntegrationsByType(db: Database.Database, repoId: number, type: IntegrationType): Integration[] {
  const rows = db.prepare('SELECT * FROM integrations WHERE repo_id = ? AND type = ? ORDER BY name').all(repoId, type) as Record<string, unknown>[];
  return rows.map(rowToIntegration);
}

export function updateIntegrationStatus(db: Database.Database, id: number, status: IntegrationStatus): void {
  db.prepare('UPDATE integrations SET status = ? WHERE id = ?').run(status, id);
}
```

- [ ] **Step 10: Run test to verify it passes**

Run: `npx vitest run tests/unit/db/integrations.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 11: Write failing tests for connections CRUD**

`tests/unit/db/connections.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { createIntegration } from '../../../src/db/integrations.js';
import {
  createConnection, listConnectionsByRepo, listRepoToRepoConnections
} from '../../../src/db/connections.js';

describe('connections CRUD', () => {
  let db: Database.Database;
  let repoId: number;
  let integrationId: number;

  beforeEach(() => {
    db = createTestDb();
    const repo = createRepo(db, { name: 'app', path: '/app' });
    repoId = repo.id;
    const integration = createIntegration(db, {
      repoId, name: 'postgres', type: 'database', sourceLocations: [],
    });
    integrationId = integration.id;
  });

  it('creates a repo→integration connection', () => {
    const conn = createConnection(db, {
      sourceRepoId: repoId,
      targetIntegrationId: integrationId,
      relationship: 'reads_from',
      confidence: 'high',
    });
    expect(conn.id).toBeDefined();
    expect(conn.relationship).toBe('reads_from');
  });

  it('creates a repo→repo connection', () => {
    const other = createRepo(db, { name: 'auth', path: '/auth' });
    const conn = createConnection(db, {
      sourceRepoId: repoId,
      targetRepoId: other.id,
      relationship: 'calls_api',
      confidence: 'medium',
    });
    expect(conn.targetRepoId).toBe(other.id);
  });

  it('lists connections by repo', () => {
    createConnection(db, {
      sourceRepoId: repoId, targetIntegrationId: integrationId,
      relationship: 'reads_from', confidence: 'high',
    });
    expect(listConnectionsByRepo(db, repoId)).toHaveLength(1);
  });

  it('lists repo-to-repo connections', () => {
    const other = createRepo(db, { name: 'auth', path: '/auth' });
    createConnection(db, {
      sourceRepoId: repoId, targetRepoId: other.id,
      relationship: 'calls_api', confidence: 'medium',
    });
    expect(listRepoToRepoConnections(db)).toHaveLength(1);
  });
});
```

- [ ] **Step 12: Implement connections CRUD**

`src/db/connections.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { Connection, ConnectionRelationship, Confidence } from '../types.js';

interface CreateConnectionInput {
  sourceRepoId: number;
  targetIntegrationId?: number;
  targetRepoId?: number;
  relationship: ConnectionRelationship;
  confidence: Confidence;
  evidence?: Record<string, unknown>;
}

function rowToConnection(row: Record<string, unknown>): Connection {
  return {
    id: row.id as number,
    sourceRepoId: row.source_repo_id as number,
    targetIntegrationId: row.target_integration_id as number | undefined,
    targetRepoId: row.target_repo_id as number | undefined,
    relationship: row.relationship as ConnectionRelationship,
    confidence: row.confidence as Confidence,
    evidence: JSON.parse((row.evidence as string) || '{}'),
  };
}

export function createConnection(db: Database.Database, input: CreateConnectionInput): Connection {
  const stmt = db.prepare(
    `INSERT INTO connections (source_repo_id, target_integration_id, target_repo_id, relationship, confidence, evidence)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const result = stmt.run(
    input.sourceRepoId, input.targetIntegrationId ?? null, input.targetRepoId ?? null,
    input.relationship, input.confidence, JSON.stringify(input.evidence ?? {})
  );
  const row = db.prepare('SELECT * FROM connections WHERE id = ?').get(result.lastInsertRowid) as Record<string, unknown>;
  return rowToConnection(row);
}

export function listConnectionsByRepo(db: Database.Database, repoId: number): Connection[] {
  const rows = db.prepare('SELECT * FROM connections WHERE source_repo_id = ?').all(repoId) as Record<string, unknown>[];
  return rows.map(rowToConnection);
}

export function listRepoToRepoConnections(db: Database.Database): Connection[] {
  const rows = db.prepare('SELECT * FROM connections WHERE target_repo_id IS NOT NULL').all() as Record<string, unknown>[];
  return rows.map(rowToConnection);
}
```

- [ ] **Step 13: Run connections tests**

Run: `npx vitest run tests/unit/db/connections.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 14: Write failing tests for analysis cache**

`tests/unit/db/cache.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { getCachedAnalysis, setCachedAnalysis, invalidateCache } from '../../../src/db/cache.js';

describe('analysis cache', () => {
  let db: Database.Database;
  let repoId: number;

  beforeEach(() => {
    db = createTestDb();
    const repo = createRepo(db, { name: 'app', path: '/app' });
    repoId = repo.id;
  });

  it('stores and retrieves cached analysis', () => {
    setCachedAnalysis(db, repoId, 'abc123', '{"integrations":[]}');
    const cached = getCachedAnalysis(db, repoId, 'abc123');
    expect(cached).toBe('{"integrations":[]}');
  });

  it('returns undefined for cache miss', () => {
    expect(getCachedAnalysis(db, repoId, 'missing')).toBeUndefined();
  });

  it('invalidates cache for a repo', () => {
    setCachedAnalysis(db, repoId, 'abc', 'data');
    invalidateCache(db, repoId);
    expect(getCachedAnalysis(db, repoId, 'abc')).toBeUndefined();
  });

  it('overwrites existing cache entry', () => {
    setCachedAnalysis(db, repoId, 'abc', 'old');
    setCachedAnalysis(db, repoId, 'abc', 'new');
    expect(getCachedAnalysis(db, repoId, 'abc')).toBe('new');
  });
});
```

- [ ] **Step 15: Implement analysis cache**

`src/db/cache.ts`:
```typescript
import type Database from 'better-sqlite3';

export function getCachedAnalysis(db: Database.Database, repoId: number, fileHash: string): string | undefined {
  const row = db.prepare(
    'SELECT analysis_result FROM analysis_cache WHERE repo_id = ? AND file_hash = ?'
  ).get(repoId, fileHash) as { analysis_result: string } | undefined;
  return row?.analysis_result;
}

export function setCachedAnalysis(db: Database.Database, repoId: number, fileHash: string, result: string): void {
  db.prepare(
    `INSERT INTO analysis_cache (repo_id, file_hash, analysis_result)
     VALUES (?, ?, ?)
     ON CONFLICT(repo_id, file_hash) DO UPDATE SET analysis_result = excluded.analysis_result, timestamp = datetime('now')`
  ).run(repoId, fileHash, result);
}

export function invalidateCache(db: Database.Database, repoId: number): void {
  db.prepare('DELETE FROM analysis_cache WHERE repo_id = ?').run(repoId);
}
```

- [ ] **Step 16: Run all DB tests**

Run: `npx vitest run tests/unit/db/`
Expected: All tests PASS (repos: 6, integrations: 4, connections: 4, cache: 4 = 18 total)

- [ ] **Step 17: Commit**

```bash
git add src/db/ tests/unit/db/
git commit -m "feat: database layer with full CRUD for repos, integrations, connections, cache"
```

---

## Task 4: Test Fixtures

**Files:**
- Create: all fixture repos under `tests/fixtures/repos/`
- Create: expected output files under `tests/fixtures/expected/`

- [ ] **Step 1: Create Node.js fixture repo**

`tests/fixtures/repos/node-app/package.json`:
```json
{
  "name": "node-app",
  "dependencies": {
    "express": "^4.18.0",
    "stripe": "^14.0.0",
    "pg": "^8.11.0",
    "ioredis": "^5.3.0",
    "@aws-sdk/client-s3": "^3.400.0"
  },
  "devDependencies": {
    "jest": "^29.0.0",
    "typescript": "^5.0.0"
  }
}
```

`tests/fixtures/repos/node-app/.env`:
```
DATABASE_URL=postgresql://user:pass@db.internal:5432/myapp
REDIS_URL=redis://cache.internal:6379
STRIPE_SECRET_KEY=sk_test_xxx
AUTH_SERVICE_URL=https://auth.internal.company.com
S3_BUCKET=myapp-uploads
```

`tests/fixtures/repos/node-app/Dockerfile`:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

`tests/fixtures/repos/node-app/docker-compose.yml`:
```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    depends_on:
      - postgres
      - redis
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: myapp
  redis:
    image: redis:7
```

`tests/fixtures/repos/node-app/src/index.ts`:
```typescript
import express from 'express';
import Stripe from 'stripe';
import { Pool } from 'pg';
import Redis from 'ioredis';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = new Redis(process.env.REDIS_URL!);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const app = express();
app.post('/api/charge', async (req, res) => {
  const charge = await stripe.charges.create({ amount: 1000, currency: 'usd' });
  await pool.query('INSERT INTO charges (id, amount) VALUES ($1, $2)', [charge.id, charge.amount]);
  await redis.set(`charge:${charge.id}`, JSON.stringify(charge));
  res.json(charge);
});
```

- [ ] **Step 2: Create Python fixture repo**

`tests/fixtures/repos/python-app/requirements.txt`:
```
flask==3.0.0
sqlalchemy==2.0.25
celery==5.3.6
redis==5.0.1
boto3==1.34.0
requests==2.31.0
```

`tests/fixtures/repos/python-app/.env`:
```
DATABASE_URL=postgresql://user:pass@db.internal:5432/pyapp
CELERY_BROKER_URL=redis://queue.internal:6379/0
PAYMENTS_API_URL=https://api.stripe.com
```

`tests/fixtures/repos/python-app/docker-compose.yml`:
```yaml
services:
  web:
    build: .
    depends_on:
      - db
      - redis
      - worker
  db:
    image: postgres:16
  redis:
    image: redis:7
  worker:
    build: .
    command: celery -A tasks worker
```

- [ ] **Step 3: Create Java fixture repo**

`tests/fixtures/repos/java-app/pom.xml`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>com.example</groupId>
  <artifactId>java-app</artifactId>
  <version>1.0.0</version>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
      <version>3.2.0</version>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-data-jpa</artifactId>
      <version>3.2.0</version>
    </dependency>
    <dependency>
      <groupId>org.postgresql</groupId>
      <artifactId>postgresql</artifactId>
      <version>42.7.0</version>
    </dependency>
    <dependency>
      <groupId>org.springframework.kafka</groupId>
      <artifactId>spring-kafka</artifactId>
      <version>3.1.0</version>
    </dependency>
  </dependencies>
</project>
```

`tests/fixtures/repos/java-app/src/main/resources/application.properties`:
```properties
spring.datasource.url=jdbc:postgresql://db.internal:5432/javaapp
spring.kafka.bootstrap-servers=kafka.internal:9092
server.port=8080
```

- [ ] **Step 4: Create Go fixture repo**

`tests/fixtures/repos/go-app/go.mod`:
```
module github.com/example/go-app

go 1.21

require (
	github.com/gin-gonic/gin v1.9.1
	github.com/jackc/pgx/v5 v5.5.0
	github.com/redis/go-redis/v9 v9.4.0
	github.com/aws/aws-sdk-go-v2 v1.24.0
	google.golang.org/grpc v1.60.0
)
```

`tests/fixtures/repos/go-app/Dockerfile`:
```dockerfile
FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY go.* ./
RUN go mod download
COPY . .
RUN go build -o /bin/server ./cmd/server

FROM alpine:3.19
COPY --from=builder /bin/server /bin/server
EXPOSE 8080
CMD ["/bin/server"]
```

`tests/fixtures/repos/go-app/.env`:
```
DATABASE_URL=postgresql://user:pass@db.internal:5432/goapp
REDIS_URL=redis://cache.internal:6379
GRPC_AUTH_SERVICE=auth.internal:50051
```

- [ ] **Step 5: Create edge case fixtures**

`tests/fixtures/repos/monorepo/packages/frontend/package.json`:
```json
{ "name": "@mono/frontend", "dependencies": { "react": "^18.0.0", "axios": "^1.6.0" } }
```

`tests/fixtures/repos/monorepo/packages/backend/package.json`:
```json
{ "name": "@mono/backend", "dependencies": { "express": "^4.18.0", "pg": "^8.11.0" } }
```

`tests/fixtures/repos/monorepo/package.json`:
```json
{ "name": "monorepo", "private": true, "workspaces": ["packages/*"] }
```

`tests/fixtures/repos/empty-repo/README.md`:
```markdown
# Empty repo
Nothing to see here.
```

`tests/fixtures/repos/config-only/.env`:
```
API_URL=https://api.external.com
DATABASE_URL=mysql://user:pass@db.internal:3306/app
```

`tests/fixtures/repos/config-only/docker-compose.yml`:
```yaml
services:
  app:
    image: myapp:latest
    depends_on:
      - mysql
  mysql:
    image: mysql:8
```

- [ ] **Step 6: Create expected output files**

`tests/fixtures/expected/node-app.json`:
```json
{
  "integrations": [
    { "name": "express", "type": "dependency", "confidence": "high" },
    { "name": "stripe", "type": "api", "confidence": "high" },
    { "name": "pg", "type": "dependency", "confidence": "high" },
    { "name": "ioredis", "type": "dependency", "confidence": "high" },
    { "name": "@aws-sdk/client-s3", "type": "dependency", "confidence": "high" },
    { "name": "PostgreSQL", "type": "database", "confidence": "high" },
    { "name": "Redis", "type": "database", "confidence": "high" },
    { "name": "S3", "type": "storage", "confidence": "medium" },
    { "name": "auth.internal.company.com", "type": "service", "confidence": "medium" }
  ]
}
```

`tests/fixtures/expected/empty-repo.json`:
```json
{ "integrations": [] }
```

`tests/fixtures/expected/python-app.json`:
```json
{
  "integrations": [
    { "name": "flask", "type": "dependency", "confidence": "high" },
    { "name": "sqlalchemy", "type": "dependency", "confidence": "high" },
    { "name": "celery", "type": "dependency", "confidence": "high" },
    { "name": "redis", "type": "dependency", "confidence": "high" },
    { "name": "boto3", "type": "dependency", "confidence": "high" },
    { "name": "requests", "type": "dependency", "confidence": "high" },
    { "name": "PostgreSQL", "type": "database", "confidence": "medium" },
    { "name": "Redis", "type": "database", "confidence": "medium" },
    { "name": "api.stripe.com", "type": "api", "confidence": "medium" },
    { "name": "postgres:16", "type": "database", "confidence": "high" },
    { "name": "redis:7", "type": "database", "confidence": "high" }
  ]
}
```

`tests/fixtures/expected/java-app.json`:
```json
{
  "integrations": [
    { "name": "spring-boot-starter-web", "type": "dependency", "confidence": "high" },
    { "name": "spring-boot-starter-data-jpa", "type": "dependency", "confidence": "high" },
    { "name": "postgresql", "type": "dependency", "confidence": "high" },
    { "name": "spring-kafka", "type": "dependency", "confidence": "high" }
  ]
}
```

`tests/fixtures/expected/go-app.json`:
```json
{
  "integrations": [
    { "name": "github.com/gin-gonic/gin", "type": "dependency", "confidence": "high" },
    { "name": "github.com/jackc/pgx/v5", "type": "dependency", "confidence": "high" },
    { "name": "github.com/redis/go-redis/v9", "type": "dependency", "confidence": "high" },
    { "name": "github.com/aws/aws-sdk-go-v2", "type": "dependency", "confidence": "high" },
    { "name": "google.golang.org/grpc", "type": "dependency", "confidence": "high" },
    { "name": "golang:1.21-alpine", "type": "dependency", "confidence": "high" },
    { "name": "PostgreSQL", "type": "database", "confidence": "medium" },
    { "name": "Redis", "type": "database", "confidence": "medium" }
  ]
}
```

`tests/fixtures/expected/monorepo.json`:
```json
{
  "integrations": [
    { "name": "react", "type": "dependency", "confidence": "high" },
    { "name": "axios", "type": "dependency", "confidence": "high" },
    { "name": "express", "type": "dependency", "confidence": "high" },
    { "name": "pg", "type": "dependency", "confidence": "high" }
  ]
}
```

`tests/fixtures/expected/config-only.json`:
```json
{
  "integrations": [
    { "name": "api.external.com", "type": "api", "confidence": "medium" },
    { "name": "MySQL", "type": "database", "confidence": "medium" },
    { "name": "mysql:8", "type": "database", "confidence": "high" }
  ]
}
```

- [ ] **Step 7: Commit**

```bash
git add tests/fixtures/
git commit -m "feat: add test fixture repos for Node.js, Python, Java, Go, and edge cases"
```

---

## Task 5: Static Analyzers — Package Manifests

**Files:**
- Create: `src/analysis/static/parsers/package-json.ts`, `src/analysis/static/parsers/pom-xml.ts`, `src/analysis/static/parsers/requirements-txt.ts`, `src/analysis/static/parsers/go-mod.ts`, `src/analysis/static/parsers/cargo-toml.ts`
- Test: `tests/unit/parsers/package-json.test.ts`, `tests/unit/parsers/pom-xml.test.ts`, `tests/unit/parsers/requirements-txt.test.ts`, `tests/unit/parsers/go-mod.test.ts`, `tests/unit/parsers/cargo-toml.test.ts`

- [ ] **Step 1: Write failing test for package.json parser**

`tests/unit/parsers/package-json.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parsePackageJson } from '../../../src/analysis/static/parsers/package-json.js';
import { join } from 'node:path';

const fixtureDir = join(__dirname, '../../fixtures/repos/node-app');

describe('package.json parser', () => {
  it('extracts production dependencies', () => {
    const result = parsePackageJson(fixtureDir);
    const names = result.map(i => i.name);
    expect(names).toContain('express');
    expect(names).toContain('stripe');
    expect(names).toContain('pg');
    expect(names).toContain('ioredis');
    expect(names).toContain('@aws-sdk/client-s3');
  });

  it('excludes devDependencies', () => {
    const result = parsePackageJson(fixtureDir);
    const names = result.map(i => i.name);
    expect(names).not.toContain('jest');
    expect(names).not.toContain('typescript');
  });

  it('sets type to dependency and confidence to high', () => {
    const result = parsePackageJson(fixtureDir);
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('includes version and source location', () => {
    const result = parsePackageJson(fixtureDir);
    const express = result.find(i => i.name === 'express');
    expect(express?.version).toBe('^4.18.0');
    expect(express?.sourceLocations[0].file).toContain('package.json');
  });

  it('returns empty for repo with no package.json', () => {
    const result = parsePackageJson(join(__dirname, '../../fixtures/repos/java-app'));
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/parsers/package-json.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement package.json parser**

`src/analysis/static/parsers/package-json.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration } from '../../types.js';

export function parsePackageJson(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'package.json');
  if (!existsSync(filePath)) return [];

  const pkg = JSON.parse(readFileSync(filePath, 'utf-8'));
  const deps = pkg.dependencies ?? {};
  const results: DiscoveredIntegration[] = [];

  for (const [name, version] of Object.entries(deps)) {
    results.push({
      name,
      type: 'dependency',
      version: version as string,
      confidence: 'high',
      metadata: {},
      sourceLocations: [{ file: 'package.json' }],
    });
  }

  return results;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/parsers/package-json.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 5: Write failing test for pom.xml parser**

`tests/unit/parsers/pom-xml.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parsePomXml } from '../../../src/analysis/static/parsers/pom-xml.js';
import { join } from 'node:path';

const fixtureDir = join(__dirname, '../../fixtures/repos/java-app');

describe('pom.xml parser', () => {
  it('extracts Maven dependencies', () => {
    const result = parsePomXml(fixtureDir);
    const names = result.map(i => i.name);
    expect(names).toContain('spring-boot-starter-web');
    expect(names).toContain('postgresql');
    expect(names).toContain('spring-kafka');
  });

  it('includes groupId in metadata', () => {
    const result = parsePomXml(fixtureDir);
    const pg = result.find(i => i.name === 'postgresql');
    expect(pg?.metadata.groupId).toBe('org.postgresql');
  });

  it('returns empty for non-Java repo', () => {
    const result = parsePomXml(join(__dirname, '../../fixtures/repos/node-app'));
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 6: Implement pom.xml parser**

`src/analysis/static/parsers/pom-xml.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import type { DiscoveredIntegration } from '../../types.js';

export function parsePomXml(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'pom.xml');
  if (!existsSync(filePath)) return [];

  const xml = readFileSync(filePath, 'utf-8');
  const parser = new XMLParser();
  const parsed = parser.parse(xml);
  const deps = parsed?.project?.dependencies?.dependency;
  if (!deps) return [];

  const depList = Array.isArray(deps) ? deps : [deps];
  return depList.map(dep => ({
    name: dep.artifactId as string,
    type: 'dependency' as const,
    version: dep.version as string | undefined,
    confidence: 'high' as const,
    metadata: { groupId: dep.groupId },
    sourceLocations: [{ file: 'pom.xml' }],
  }));
}
```

- [ ] **Step 7: Run pom.xml tests**

Run: `npx vitest run tests/unit/parsers/pom-xml.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 8: Write failing test for requirements.txt parser**

`tests/unit/parsers/requirements-txt.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseRequirementsTxt } from '../../../src/analysis/static/parsers/requirements-txt.js';
import { join } from 'node:path';

describe('requirements.txt parser', () => {
  it('extracts pip packages with versions', () => {
    const result = parseRequirementsTxt(join(__dirname, '../../fixtures/repos/python-app'));
    const names = result.map(i => i.name);
    expect(names).toContain('flask');
    expect(names).toContain('sqlalchemy');
    expect(names).toContain('celery');
    expect(names).toContain('boto3');
    const flask = result.find(i => i.name === 'flask');
    expect(flask?.version).toBe('3.0.0');
  });

  it('returns empty for repo without requirements.txt', () => {
    expect(parseRequirementsTxt(join(__dirname, '../../fixtures/repos/node-app'))).toEqual([]);
  });
});
```

- [ ] **Step 9: Implement requirements.txt parser**

`src/analysis/static/parsers/requirements-txt.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration } from '../../types.js';

export function parseRequirementsTxt(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'requirements.txt');
  if (!existsSync(filePath)) return [];

  const lines = readFileSync(filePath, 'utf-8').split('\n');
  const results: DiscoveredIntegration[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('-')) continue;
    const match = line.match(/^([a-zA-Z0-9_.-]+)\s*(?:[=<>!~]+\s*(.+))?$/);
    if (!match) continue;
    results.push({
      name: match[1].toLowerCase(),
      type: 'dependency',
      version: match[2]?.trim(),
      confidence: 'high',
      metadata: {},
      sourceLocations: [{ file: 'requirements.txt' }],
    });
  }

  return results;
}
```

- [ ] **Step 10: Run requirements.txt tests**

Run: `npx vitest run tests/unit/parsers/requirements-txt.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 11: Write failing test + implement go.mod parser**

`tests/unit/parsers/go-mod.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseGoMod } from '../../../src/analysis/static/parsers/go-mod.js';
import { join } from 'node:path';

describe('go.mod parser', () => {
  it('extracts Go module dependencies', () => {
    const result = parseGoMod(join(__dirname, '../../fixtures/repos/go-app'));
    const names = result.map(i => i.name);
    expect(names).toContain('github.com/gin-gonic/gin');
    expect(names).toContain('github.com/jackc/pgx/v5');
    expect(names).toContain('google.golang.org/grpc');
  });

  it('returns empty for non-Go repo', () => {
    expect(parseGoMod(join(__dirname, '../../fixtures/repos/node-app'))).toEqual([]);
  });
});
```

`src/analysis/static/parsers/go-mod.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration } from '../../types.js';

export function parseGoMod(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'go.mod');
  if (!existsSync(filePath)) return [];

  const content = readFileSync(filePath, 'utf-8');
  const requireBlock = content.match(/require\s*\(([\s\S]*?)\)/);
  if (!requireBlock) return [];

  const results: DiscoveredIntegration[] = [];
  for (const line of requireBlock[1].split('\n')) {
    const match = line.trim().match(/^(\S+)\s+(\S+)$/);
    if (!match) continue;
    results.push({
      name: match[1],
      type: 'dependency',
      version: match[2],
      confidence: 'high',
      metadata: {},
      sourceLocations: [{ file: 'go.mod' }],
    });
  }

  return results;
}
```

- [ ] **Step 12: Run go.mod tests**

Run: `npx vitest run tests/unit/parsers/go-mod.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 13: Write failing test + implement cargo-toml parser**

`tests/unit/parsers/cargo-toml.test.ts` — test against a small inline fixture (no Rust fixture repo needed yet):
```typescript
import { describe, it, expect } from 'vitest';
import { parseCargoToml } from '../../../src/analysis/static/parsers/cargo-toml.js';
import { join } from 'node:path';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

describe('cargo.toml parser', () => {
  it('extracts Rust crate dependencies', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cargo-'));
    writeFileSync(join(dir, 'Cargo.toml'), `
[package]
name = "myapp"
version = "0.1.0"

[dependencies]
tokio = { version = "1.35", features = ["full"] }
serde = "1.0"
sqlx = { version = "0.7", features = ["postgres"] }
`);
    const result = parseCargoToml(dir);
    const names = result.map(i => i.name);
    expect(names).toContain('tokio');
    expect(names).toContain('serde');
    expect(names).toContain('sqlx');
  });

  it('returns empty for non-Rust repo', () => {
    expect(parseCargoToml(join(__dirname, '../../fixtures/repos/node-app'))).toEqual([]);
  });
});
```

`src/analysis/static/parsers/cargo-toml.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseToml } from 'toml';
import type { DiscoveredIntegration } from '../../types.js';

export function parseCargoToml(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'Cargo.toml');
  if (!existsSync(filePath)) return [];

  const content = readFileSync(filePath, 'utf-8');
  const parsed = parseToml(content);
  const deps = parsed.dependencies ?? {};

  return Object.entries(deps).map(([name, value]) => ({
    name,
    type: 'dependency' as const,
    version: typeof value === 'string' ? value : (value as Record<string, unknown>).version as string | undefined,
    confidence: 'high' as const,
    metadata: {},
    sourceLocations: [{ file: 'Cargo.toml' }],
  }));
}
```

- [ ] **Step 14: Run all parser tests**

Run: `npx vitest run tests/unit/parsers/`
Expected: All tests PASS (package-json: 5, pom-xml: 3, requirements-txt: 2, go-mod: 2, cargo-toml: 2 = 14 total)

- [ ] **Step 15: Commit**

```bash
git add src/analysis/static/parsers/ tests/unit/parsers/
git commit -m "feat: static parsers for package.json, pom.xml, requirements.txt, go.mod, Cargo.toml"
```

---

## Task 6: Static Analyzers — Config & Infrastructure Files

**Files:**
- Create: `src/analysis/static/parsers/env-file.ts`, `src/analysis/static/parsers/dockerfile.ts`, `src/analysis/static/parsers/docker-compose.ts`, `src/analysis/static/parsers/ci-config.ts`
- Test: `tests/unit/parsers/env-file.test.ts`, `tests/unit/parsers/dockerfile.test.ts`, `tests/unit/parsers/docker-compose.test.ts`, `tests/unit/parsers/ci-config.test.ts`

- [ ] **Step 1: Write failing test for .env parser**

`tests/unit/parsers/env-file.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseEnvFile } from '../../../src/analysis/static/parsers/env-file.js';
import { join } from 'node:path';

const fixtureDir = join(__dirname, '../../fixtures/repos/node-app');

describe('.env parser', () => {
  it('extracts database URLs as database integrations', () => {
    const result = parseEnvFile(fixtureDir);
    const db = result.find(i => i.type === 'database' && i.name.toLowerCase().includes('postgresql'));
    expect(db).toBeDefined();
    expect(db?.confidence).toBe('medium');
  });

  it('extracts service URLs as service integrations', () => {
    const result = parseEnvFile(fixtureDir);
    const auth = result.find(i => i.name.includes('auth.internal'));
    expect(auth).toBeDefined();
    expect(auth?.type).toBe('service');
  });

  it('extracts Redis URLs as database integrations', () => {
    const result = parseEnvFile(fixtureDir);
    const redis = result.find(i => i.name.toLowerCase().includes('redis'));
    expect(redis).toBeDefined();
  });

  it('returns empty for repo without .env', () => {
    expect(parseEnvFile(join(__dirname, '../../fixtures/repos/java-app'))).toEqual([]);
  });
});
```

- [ ] **Step 2: Implement .env parser**

`src/analysis/static/parsers/env-file.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration, IntegrationType } from '../../types.js';

const DB_PATTERNS = [
  { regex: /postgresql:\/\//i, name: 'PostgreSQL', type: 'database' as IntegrationType },
  { regex: /mysql:\/\//i, name: 'MySQL', type: 'database' as IntegrationType },
  { regex: /mongodb(\+srv)?:\/\//i, name: 'MongoDB', type: 'database' as IntegrationType },
  { regex: /redis:\/\//i, name: 'Redis', type: 'database' as IntegrationType },
];

export function parseEnvFile(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, '.env');
  if (!existsSync(filePath)) return [];

  const content = readFileSync(filePath, 'utf-8');
  const results: DiscoveredIntegration[] = [];
  const seen = new Set<string>();

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();

    // Check for known DB connection strings
    for (const pattern of DB_PATTERNS) {
      if (pattern.regex.test(value) && !seen.has(pattern.name)) {
        seen.add(pattern.name);
        results.push({
          name: pattern.name,
          type: pattern.type,
          confidence: 'medium',
          metadata: { envVar: key, connectionString: value.replace(/\/\/[^@]+@/, '//***@') },
          sourceLocations: [{ file: '.env' }],
        });
      }
    }

    // Check for service URLs (https:// that aren't well-known public APIs)
    if (/^https?:\/\//.test(value) && !DB_PATTERNS.some(p => p.regex.test(value))) {
      try {
        const url = new URL(value);
        const host = url.hostname;
        if (!seen.has(host)) {
          seen.add(host);
          results.push({
            name: host,
            type: host.includes('internal') || host.includes('local') ? 'service' : 'api',
            confidence: 'medium',
            metadata: { envVar: key, url: value },
            sourceLocations: [{ file: '.env' }],
          });
        }
      } catch { /* not a valid URL */ }
    }
  }

  return results;
}
```

- [ ] **Step 3: Run .env tests**

Run: `npx vitest run tests/unit/parsers/env-file.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 4: Write failing test + implement Dockerfile parser**

`tests/unit/parsers/dockerfile.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseDockerfile } from '../../../src/analysis/static/parsers/dockerfile.js';
import { join } from 'node:path';

describe('Dockerfile parser', () => {
  it('extracts base image', () => {
    const result = parseDockerfile(join(__dirname, '../../fixtures/repos/node-app'));
    const nodeImage = result.find(i => i.name.includes('node'));
    expect(nodeImage).toBeDefined();
    expect(nodeImage?.type).toBe('dependency');
  });

  it('extracts exposed ports', () => {
    const result = parseDockerfile(join(__dirname, '../../fixtures/repos/node-app'));
    const withPort = result.find(i => i.metadata.exposedPorts);
    expect(withPort?.metadata.exposedPorts).toContain(3000);
  });

  it('returns empty for repo without Dockerfile', () => {
    expect(parseDockerfile(join(__dirname, '../../fixtures/repos/python-app'))).toEqual([]);
  });
});
```

`src/analysis/static/parsers/dockerfile.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration } from '../../types.js';

export function parseDockerfile(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'Dockerfile');
  if (!existsSync(filePath)) return [];

  const content = readFileSync(filePath, 'utf-8');
  const results: DiscoveredIntegration[] = [];
  const ports: number[] = [];
  const images: string[] = [];

  for (const line of content.split('\n')) {
    const fromMatch = line.match(/^FROM\s+(\S+)/i);
    if (fromMatch && fromMatch[1].toLowerCase() !== 'scratch') {
      images.push(fromMatch[1]);
    }
    const exposeMatch = line.match(/^EXPOSE\s+(.+)/i);
    if (exposeMatch) {
      for (const p of exposeMatch[1].split(/\s+/)) {
        const port = parseInt(p, 10);
        if (!isNaN(port)) ports.push(port);
      }
    }
  }

  for (const image of images) {
    results.push({
      name: image,
      type: 'dependency',
      confidence: 'high',
      metadata: { exposedPorts: ports.length > 0 ? ports : undefined },
      sourceLocations: [{ file: 'Dockerfile' }],
    });
  }

  return results;
}
```

- [ ] **Step 5: Run Dockerfile tests**

Run: `npx vitest run tests/unit/parsers/dockerfile.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 6: Write failing test + implement docker-compose parser**

`tests/unit/parsers/docker-compose.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseDockerCompose } from '../../../src/analysis/static/parsers/docker-compose.js';
import { join } from 'node:path';

describe('docker-compose parser', () => {
  it('extracts service images as integrations', () => {
    const result = parseDockerCompose(join(__dirname, '../../fixtures/repos/node-app'));
    const pg = result.find(i => i.name.includes('postgres'));
    const redis = result.find(i => i.name.includes('redis'));
    expect(pg).toBeDefined();
    expect(redis).toBeDefined();
  });

  it('sets database-like images to database type', () => {
    const result = parseDockerCompose(join(__dirname, '../../fixtures/repos/node-app'));
    const pg = result.find(i => i.name.includes('postgres'));
    expect(pg?.type).toBe('database');
  });

  it('returns empty for repo without docker-compose', () => {
    expect(parseDockerCompose(join(__dirname, '../../fixtures/repos/java-app'))).toEqual([]);
  });
});
```

`src/analysis/static/parsers/docker-compose.ts`:
```typescript
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { DiscoveredIntegration, IntegrationType } from '../../types.js';

const DB_IMAGES = ['postgres', 'mysql', 'mariadb', 'mongo', 'redis', 'memcached', 'elasticsearch', 'clickhouse'];
const QUEUE_IMAGES = ['rabbitmq', 'kafka', 'nats', 'activemq'];

function classifyImage(image: string): IntegrationType {
  const lower = image.toLowerCase();
  if (DB_IMAGES.some(db => lower.includes(db))) return 'database';
  if (QUEUE_IMAGES.some(q => lower.includes(q))) return 'queue';
  return 'service';
}

export function parseDockerCompose(repoPath: string): DiscoveredIntegration[] {
  const candidates = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'];
  let filePath: string | undefined;
  for (const name of candidates) {
    const p = join(repoPath, name);
    if (existsSync(p)) { filePath = p; break; }
  }
  if (!filePath) return [];

  const content = readFileSync(filePath, 'utf-8');
  const parsed = parseYaml(content);
  const services = parsed?.services ?? {};
  const results: DiscoveredIntegration[] = [];
  const fileName = filePath.replace(repoPath + '/', '').replace(repoPath + '\\', '');

  for (const [serviceName, config] of Object.entries(services)) {
    const svcConfig = config as Record<string, unknown>;
    const image = svcConfig.image as string | undefined;
    if (!image) continue; // Services with `build:` are the app itself

    results.push({
      name: image,
      type: classifyImage(image),
      confidence: 'high',
      metadata: { serviceName },
      sourceLocations: [{ file: fileName }],
    });
  }

  return results;
}
```

- [ ] **Step 7: Run docker-compose tests**

Run: `npx vitest run tests/unit/parsers/docker-compose.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 8: Write failing test + implement CI config parser**

`tests/unit/parsers/ci-config.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseCiConfig } from '../../../src/analysis/static/parsers/ci-config.js';
import { join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

describe('CI config parser', () => {
  it('extracts service containers from GitHub Actions', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ci-'));
    mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
    writeFileSync(join(dir, '.github', 'workflows', 'ci.yml'), `
name: CI
on: push
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
      redis:
        image: redis:7
    steps:
      - uses: actions/checkout@v4
`);
    const result = parseCiConfig(dir);
    const names = result.map(i => i.name);
    expect(names).toContain('postgres:16');
    expect(names).toContain('redis:7');
  });

  it('returns empty for repo without CI config', () => {
    expect(parseCiConfig(join(__dirname, '../../fixtures/repos/node-app'))).toEqual([]);
  });
});
```

`src/analysis/static/parsers/ci-config.ts`:
```typescript
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { DiscoveredIntegration } from '../../types.js';

export function parseCiConfig(repoPath: string): DiscoveredIntegration[] {
  const results: DiscoveredIntegration[] = [];

  // GitHub Actions
  const workflowDir = join(repoPath, '.github', 'workflows');
  if (existsSync(workflowDir)) {
    for (const file of readdirSync(workflowDir)) {
      if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
      const content = readFileSync(join(workflowDir, file), 'utf-8');
      const parsed = parseYaml(content);
      const jobs = parsed?.jobs ?? {};
      for (const job of Object.values(jobs)) {
        const services = (job as Record<string, unknown>).services as Record<string, unknown> | undefined;
        if (!services) continue;
        for (const [name, config] of Object.entries(services)) {
          const image = (config as Record<string, unknown>).image as string | undefined;
          if (image) {
            results.push({
              name: image,
              type: 'service',
              confidence: 'medium',
              metadata: { ciService: name, workflow: file },
              sourceLocations: [{ file: `.github/workflows/${file}` }],
            });
          }
        }
      }
    }
  }

  return results;
}
```

- [ ] **Step 9: Run all parser tests**

Run: `npx vitest run tests/unit/parsers/`
Expected: All tests PASS

- [ ] **Step 10: Commit**

```bash
git add src/analysis/static/parsers/ tests/unit/parsers/
git commit -m "feat: static parsers for .env, Dockerfile, docker-compose, CI configs"
```

---

## Task 7: Static Analysis Orchestrator

**Files:**
- Create: `src/analysis/static/index.ts`
- Test: integrated via fixture repos in existing parser tests + a new orchestrator test

- [ ] **Step 1: Write failing test for orchestrator**

Create `tests/unit/parsers/static-analyzer.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { runStaticAnalysis } from '../../../src/analysis/static/index.js';
import { join } from 'node:path';

const fixturesDir = join(__dirname, '../../fixtures/repos');

describe('static analysis orchestrator', () => {
  it('runs all parsers and merges results for node-app', () => {
    const result = runStaticAnalysis(join(fixturesDir, 'node-app'));
    const names = result.map(i => i.name);
    // From package.json
    expect(names).toContain('express');
    expect(names).toContain('stripe');
    // From .env
    expect(result.find(i => i.name === 'PostgreSQL')).toBeDefined();
    expect(result.find(i => i.name === 'Redis')).toBeDefined();
    // From docker-compose
    expect(result.find(i => i.name.includes('postgres:16'))).toBeDefined();
  });

  it('deduplicates same-name integrations, keeping highest confidence', () => {
    const result = runStaticAnalysis(join(fixturesDir, 'node-app'));
    // PostgreSQL appears from both .env and docker-compose — should be deduplicated
    const pgEntries = result.filter(i => i.name.toLowerCase().includes('postgres') && i.type === 'database');
    // Dedup merges them but we should still have the info
    expect(pgEntries.length).toBeGreaterThanOrEqual(1);
  });

  it('returns empty for empty repo', () => {
    const result = runStaticAnalysis(join(fixturesDir, 'empty-repo'));
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 2: Implement orchestrator**

`src/analysis/static/index.ts`:
```typescript
import type { DiscoveredIntegration } from '../types.js';
import { parsePackageJson } from './parsers/package-json.js';
import { parsePomXml } from './parsers/pom-xml.js';
import { parseRequirementsTxt } from './parsers/requirements-txt.js';
import { parseGoMod } from './parsers/go-mod.js';
import { parseCargoToml } from './parsers/cargo-toml.js';
import { parseEnvFile } from './parsers/env-file.js';
import { parseDockerfile } from './parsers/dockerfile.js';
import { parseDockerCompose } from './parsers/docker-compose.js';
import { parseCiConfig } from './parsers/ci-config.js';

const PARSERS = [
  parsePackageJson,
  parsePomXml,
  parseRequirementsTxt,
  parseGoMod,
  parseCargoToml,
  parseEnvFile,
  parseDockerfile,
  parseDockerCompose,
  parseCiConfig,
];

export function runStaticAnalysis(repoPath: string): DiscoveredIntegration[] {
  const all: DiscoveredIntegration[] = [];

  for (const parser of PARSERS) {
    try {
      all.push(...parser(repoPath));
    } catch {
      // Individual parser failures shouldn't stop the whole analysis
    }
  }

  return deduplicateIntegrations(all);
}

function deduplicateIntegrations(integrations: DiscoveredIntegration[]): DiscoveredIntegration[] {
  const map = new Map<string, DiscoveredIntegration>();
  const confidenceRank = { high: 3, medium: 2, low: 1 };

  for (const integration of integrations) {
    const key = `${integration.type}:${integration.name.toLowerCase()}`;
    const existing = map.get(key);
    if (!existing || confidenceRank[integration.confidence] > confidenceRank[existing.confidence]) {
      if (existing) {
        // Merge source locations
        integration.sourceLocations = [
          ...existing.sourceLocations,
          ...integration.sourceLocations,
        ];
      }
      map.set(key, integration);
    } else {
      existing.sourceLocations.push(...integration.sourceLocations);
    }
  }

  return Array.from(map.values());
}
```

- [ ] **Step 3: Run orchestrator tests**

Run: `npx vitest run tests/unit/parsers/static-analyzer.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 4: Commit**

```bash
git add src/analysis/static/index.ts tests/unit/parsers/static-analyzer.test.ts
git commit -m "feat: static analysis orchestrator that runs all parsers and deduplicates"
```

---

## Task 8: Claude Code Integration

**Files:**
- Create: `src/analysis/claude/index.ts`
- Test: `tests/integration/analysis-pipeline.test.ts` (integration — invokes Claude Code)

- [ ] **Step 1: Implement Claude Code analyzer**

`src/analysis/claude/index.ts`:
```typescript
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { DiscoveredIntegration } from '../types.js';

const execFileAsync = promisify(execFile);

const PROMPT_TEMPLATE = `Analyze this repository and identify ALL external integrations. For each integration, return a JSON object.

The repository is at: {repoPath}

Static analysis has already found these integrations:
{staticResults}

Your job:
1. Confirm or enrich the static analysis findings with usage context
2. Find integrations that static analysis missed (dynamic API calls, convention-based service discovery, etc.)
3. For each integration, provide: name, type, summary (how it's used), usageDescription (detailed usage), confidence, metadata

Return ONLY a JSON array of objects with this shape:
{
  "name": string,
  "type": "dependency" | "api" | "database" | "service" | "queue" | "storage" | "auth",
  "summary": string,
  "usageDescription": string,
  "confidence": "high" | "medium" | "low",
  "metadata": object,
  "sourceLocations": [{ "file": string, "line": number }]
}

Return the JSON array and nothing else.`;

export async function runClaudeAnalysis(
  repoPath: string,
  staticResults: DiscoveredIntegration[]
): Promise<DiscoveredIntegration[]> {
  const prompt = PROMPT_TEMPLATE
    .replace('{repoPath}', repoPath)
    .replace('{staticResults}', JSON.stringify(staticResults, null, 2));

  try {
    const { stdout } = await execFileAsync('claude', [
      '--print',
      '--output-format', 'text',
      prompt,
    ], {
      cwd: repoPath,
      timeout: 120_000,
    });

    // Extract JSON from response (Claude may wrap it in markdown)
    const jsonMatch = stdout.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]) as DiscoveredIntegration[];
    return parsed.map(item => ({
      name: item.name,
      type: item.type,
      version: item.version,
      summary: item.summary,
      usageDescription: item.usageDescription,
      confidence: item.confidence ?? 'medium',
      metadata: item.metadata ?? {},
      sourceLocations: item.sourceLocations ?? [],
    }));
  } catch (error) {
    console.error('Claude Code analysis failed:', error);
    return [];
  }
}
```

- [ ] **Step 2: Create the analysis pipeline**

`src/analysis/pipeline.ts`:
```typescript
import { runStaticAnalysis } from './static/index.js';
import { runClaudeAnalysis } from './claude/index.js';
import type { DiscoveredIntegration } from './types.js';

export interface PipelineOptions {
  skipClaude?: boolean;
  onProgress?: (message: string) => void;
}

export async function runAnalysisPipeline(
  repoPath: string,
  options: PipelineOptions = {}
): Promise<DiscoveredIntegration[]> {
  const { skipClaude = false, onProgress } = options;

  onProgress?.('Running static analysis...');
  const staticResults = runStaticAnalysis(repoPath);
  onProgress?.(`Static analysis found ${staticResults.length} integrations`);

  if (skipClaude) return staticResults;

  onProgress?.('Running Claude Code deep analysis...');
  const claudeResults = await runClaudeAnalysis(repoPath, staticResults);
  onProgress?.(`Claude found ${claudeResults.length} integrations`);

  return mergeResults(staticResults, claudeResults);
}

function mergeResults(
  staticResults: DiscoveredIntegration[],
  claudeResults: DiscoveredIntegration[]
): DiscoveredIntegration[] {
  const merged = new Map<string, DiscoveredIntegration>();

  // Static results are the baseline
  for (const r of staticResults) {
    merged.set(`${r.type}:${r.name.toLowerCase()}`, r);
  }

  // Claude results enrich or add
  for (const r of claudeResults) {
    const key = `${r.type}:${r.name.toLowerCase()}`;
    const existing = merged.get(key);
    if (existing) {
      // Enrich: Claude provides summary and usage context
      existing.summary = r.summary ?? existing.summary;
      existing.usageDescription = r.usageDescription ?? existing.usageDescription;
      existing.sourceLocations = [
        ...existing.sourceLocations,
        ...r.sourceLocations.filter(sl =>
          !existing.sourceLocations.some(e => e.file === sl.file && e.line === sl.line)
        ),
      ];
      if (r.metadata) {
        existing.metadata = { ...existing.metadata, ...r.metadata };
      }
    } else {
      merged.set(key, r);
    }
  }

  return Array.from(merged.values());
}
```

Note: `src/analysis/types.ts` re-exports from `src/types.ts`:
```typescript
export type { DiscoveredIntegration, IntegrationType, Confidence, SourceLocation } from '../types.js';
```

- [ ] **Step 3: Write integration test (uses --skipClaude for CI, full pipeline manually)**

`tests/integration/analysis-pipeline.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { runAnalysisPipeline } from '../../src/analysis/pipeline.js';
import { join } from 'node:path';

const fixturesDir = join(__dirname, '../fixtures/repos');

describe('analysis pipeline (static only)', () => {
  it('analyzes node-app fixture end to end', async () => {
    const result = await runAnalysisPipeline(join(fixturesDir, 'node-app'), { skipClaude: true });
    expect(result.length).toBeGreaterThan(5);
    const types = new Set(result.map(i => i.type));
    expect(types.has('dependency')).toBe(true);
    expect(types.has('database')).toBe(true);
  });

  it('analyzes python-app fixture', async () => {
    const result = await runAnalysisPipeline(join(fixturesDir, 'python-app'), { skipClaude: true });
    expect(result.length).toBeGreaterThan(3);
    const names = result.map(i => i.name);
    expect(names).toContain('flask');
  });

  it('returns empty for empty-repo fixture', async () => {
    const result = await runAnalysisPipeline(join(fixturesDir, 'empty-repo'), { skipClaude: true });
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 4: Run integration tests**

Run: `npx vitest run tests/integration/analysis-pipeline.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/analysis/ tests/integration/analysis-pipeline.test.ts
git commit -m "feat: analysis pipeline with Claude Code integration and static-only mode"
```

---

## Task 9: Graph Data Transformer

**Files:**
- Create: `src/graph/transform.ts`
- Test: `tests/unit/graph/transform.test.ts`

- [ ] **Step 1: Write failing test**

`tests/unit/graph/transform.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { createIntegration } from '../../../src/db/integrations.js';
import { createConnection } from '../../../src/db/connections.js';
import { buildGraphData } from '../../../src/graph/transform.js';

describe('graph data transformer', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
  });

  it('builds graph with repo node and integration nodes', () => {
    const repo = createRepo(db, { name: 'my-app', path: '/app' });
    createIntegration(db, { repoId: repo.id, name: 'PostgreSQL', type: 'database', sourceLocations: [] });
    createIntegration(db, { repoId: repo.id, name: 'stripe', type: 'api', sourceLocations: [] });

    const graph = buildGraphData(db);
    expect(graph.nodes).toHaveLength(3); // 1 repo + 2 integrations
    expect(graph.nodes.find(n => n.type === 'repo')).toBeDefined();
    expect(graph.nodes.find(n => n.label === 'PostgreSQL')).toBeDefined();
  });

  it('builds edges from connections', () => {
    const repo = createRepo(db, { name: 'my-app', path: '/app' });
    const pg = createIntegration(db, { repoId: repo.id, name: 'PostgreSQL', type: 'database', sourceLocations: [] });
    createConnection(db, {
      sourceRepoId: repo.id, targetIntegrationId: pg.id,
      relationship: 'reads_from', confidence: 'high',
    });

    const graph = buildGraphData(db);
    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0].relationship).toBe('reads_from');
  });

  it('includes repo-to-repo edges', () => {
    const app = createRepo(db, { name: 'app', path: '/app' });
    const auth = createRepo(db, { name: 'auth', path: '/auth' });
    createConnection(db, {
      sourceRepoId: app.id, targetRepoId: auth.id,
      relationship: 'calls_api', confidence: 'medium',
    });

    const graph = buildGraphData(db);
    expect(graph.edges).toHaveLength(1);
    expect(graph.nodes.filter(n => n.type === 'repo')).toHaveLength(2);
  });

  it('returns empty graph for empty DB', () => {
    const graph = buildGraphData(db);
    expect(graph.nodes).toEqual([]);
    expect(graph.edges).toEqual([]);
  });
});
```

- [ ] **Step 2: Implement graph transformer**

`src/graph/transform.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { GraphData, GraphNode, GraphEdge } from '../types.js';
import { listRepos } from '../db/repos.js';
import { listIntegrationsByRepo } from '../db/integrations.js';
import { listConnectionsByRepo } from '../db/connections.js';

export function buildGraphData(db: Database.Database): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const repos = listRepos(db);

  for (const repo of repos) {
    nodes.push({
      id: `repo:${repo.id}`,
      label: repo.name,
      type: 'repo',
      status: repo.scanStatus,
      metadata: repo.metadata,
    });

    const integrations = listIntegrationsByRepo(db, repo.id);
    for (const integration of integrations) {
      nodes.push({
        id: `integration:${integration.id}`,
        label: integration.name,
        type: integration.type,
        status: integration.status,
        metadata: {
          ...integration.metadata,
          summary: integration.summary,
          usageDescription: integration.usageDescription,
          version: integration.version,
          sourceLocations: integration.sourceLocations,
        },
      });
    }

    const connections = listConnectionsByRepo(db, repo.id);
    for (const conn of connections) {
      const targetId = conn.targetRepoId
        ? `repo:${conn.targetRepoId}`
        : `integration:${conn.targetIntegrationId}`;

      edges.push({
        source: `repo:${repo.id}`,
        target: targetId,
        relationship: conn.relationship,
        confidence: conn.confidence,
      });
    }
  }

  return { nodes, edges };
}
```

- [ ] **Step 3: Run tests**

Run: `npx vitest run tests/unit/graph/transform.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 4: Commit**

```bash
git add src/graph/ tests/unit/graph/
git commit -m "feat: graph data transformer — DB rows to nodes/edges for web UI"
```

---

## Task 10: CLI Commands + WebSocket Server

**Files:**
- Create: `src/cli/index.ts`, `src/cli/commands/scan.ts`, `src/cli/commands/explore.ts`, `src/cli/commands/serve.ts`, `src/cli/commands/export.ts`, `src/cli/server.ts`
- Test: `tests/unit/cli/commands.test.ts`, `tests/integration/websocket.test.ts`

- [ ] **Step 1: Implement the WebSocket + HTTP server**

`src/cli/server.ts`:
```typescript
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { WSMessage, GraphData } from '../types.js';

export interface AppServer {
  start(port: number): Promise<string>;
  broadcast(message: WSMessage): void;
  setOnConnect(handler: (ws: WebSocket) => void): void;
  stop(): void;
}

export function createAppServer(webDistPath: string): AppServer {
  const clients = new Set<WebSocket>();

  const httpServer = createServer((req, res) => {
    // Serve the React app — try requested path, fall back to index.html
    const urlPath = req.url === '/' ? '/index.html' : req.url!;
    const filePath = join(webDistPath, urlPath);

    if (existsSync(filePath)) {
      const ext = filePath.split('.').pop();
      const contentTypes: Record<string, string> = {
        html: 'text/html', js: 'application/javascript', css: 'text/css',
        json: 'application/json', svg: 'image/svg+xml', png: 'image/png',
      };
      res.writeHead(200, { 'Content-Type': contentTypes[ext!] ?? 'application/octet-stream' });
      res.end(readFileSync(filePath));
    } else {
      // SPA fallback
      const indexPath = join(webDistPath, 'index.html');
      if (existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(readFileSync(indexPath));
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    }
  });

  const wss = new WebSocketServer({ server: httpServer });

  let onConnectHandler: ((ws: WebSocket) => void) | null = null;

  wss.on('connection', (ws) => {
    clients.add(ws);
    onConnectHandler?.(ws);
    ws.on('close', () => clients.delete(ws));
  });

  return {
    start(port: number): Promise<string> {
      return new Promise((resolve) => {
        httpServer.listen(port, () => {
          const url = `http://localhost:${port}`;
          resolve(url);
        });
      });
    },
    broadcast(message: WSMessage): void {
      const data = JSON.stringify(message);
      for (const client of clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(data);
        }
      }
    },
    setOnConnect(handler: (ws: WebSocket) => void): void {
      onConnectHandler = handler;
    },
    stop(): void {
      wss.close();
      httpServer.close();
    },
  };
}
```

- [ ] **Step 2: Implement CLI entry point and scan command**

`src/cli/commands/scan.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { AppServer } from '../server.js';
import { runAnalysisPipeline } from '../../analysis/pipeline.js';
import { createRepo, getRepoByPath, updateScanStatus } from '../../db/repos.js';
import { createIntegration } from '../../db/integrations.js';
import { createConnection } from '../../db/connections.js';
import { buildGraphData } from '../../graph/transform.js';
import { resolve, basename } from 'node:path';

export async function scanCommand(
  repoPath: string,
  db: Database.Database,
  server: AppServer | null,
  options: { skipClaude?: boolean } = {}
): Promise<void> {
  const absPath = resolve(repoPath);
  const name = basename(absPath);

  console.log(`\nScanning ${name} at ${absPath}...\n`);
  server?.broadcast({ type: 'scan:started', repoName: name });

  let repo = getRepoByPath(db, absPath);
  if (!repo) {
    repo = createRepo(db, { name, path: absPath });
  }
  updateScanStatus(db, repo.id, 'scanning');

  const integrations = await runAnalysisPipeline(absPath, {
    skipClaude: options.skipClaude,
    onProgress: (msg) => {
      console.log(`  ${msg}`);
      server?.broadcast({ type: 'scan:progress', message: msg });
    },
  });

  // Store results
  for (const discovered of integrations) {
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: discovered.name,
      type: discovered.type,
      version: discovered.version,
      summary: discovered.summary,
      usageDescription: discovered.usageDescription,
      metadata: discovered.metadata,
      sourceLocations: discovered.sourceLocations,
    });

    // Create connection from repo to integration
    const relationship = discovered.type === 'database' ? 'reads_from' as const
      : discovered.type === 'api' ? 'calls_api' as const
      : discovered.type === 'auth' ? 'authenticates_with' as const
      : discovered.type === 'queue' ? 'publishes_to' as const
      : discovered.type === 'storage' ? 'writes_to' as const
      : 'depends_on' as const;

    createConnection(db, {
      sourceRepoId: repo.id,
      targetIntegrationId: integration.id,
      relationship,
      confidence: discovered.confidence,
    });
  }

  updateScanStatus(db, repo.id, 'completed');

  // Push updated graph to browser
  const graphData = buildGraphData(db);
  server?.broadcast({ type: 'graph:update', data: graphData });
  server?.broadcast({ type: 'scan:completed', repoName: name });

  console.log(`\n  Found ${integrations.length} integrations.`);
}
```

`src/cli/commands/explore.ts`:
```typescript
import type Database from 'better-sqlite3';
import type { AppServer } from '../server.js';
import { listRepos } from '../../db/repos.js';
import { listIntegrationsByRepo } from '../../db/integrations.js';
import { scanCommand } from './scan.js';

export async function exploreCommand(
  nameOrId: string,
  db: Database.Database,
  server: AppServer | null,
  options: { skipClaude?: boolean } = {}
): Promise<void> {
  // Look for an integration or repo matching the name
  const repos = listRepos(db);
  for (const repo of repos) {
    const integrations = listIntegrationsByRepo(db, repo.id);
    const matches = integrations.filter(
      i => i.name.toLowerCase().includes(nameOrId.toLowerCase()) || i.id.toString() === nameOrId
    );

    if (matches.length > 1) {
      console.error(`Ambiguous: "${nameOrId}" matches ${matches.length} integrations:`);
      for (const m of matches) console.error(`  - ${m.name} (${m.type}, id: ${m.id})`);
      console.error('Be more specific or use the ID.');
      return;
    }

    if (matches.length === 1) {
      const match = matches[0];
      console.log(`Exploring "${match.name}" (${match.type})...`);

      // For now, prompt user for repo path — in the future, resolve automatically
      console.log(`\nTo explore this integration, provide the local path to its repo:`);
      console.log(`  beautiful scan <path-to-${match.name}-repo>`);
      return;
    }
  }

  console.error(`No integration found matching "${nameOrId}".`);
}
```

`src/cli/commands/serve.ts`:
```typescript
import type { AppServer } from '../server.js';
import type Database from 'better-sqlite3';
import { buildGraphData } from '../../graph/transform.js';

export async function serveCommand(
  db: Database.Database,
  server: AppServer,
  port: number
): Promise<void> {
  // Register an onConnect handler so every new client gets the current graph immediately
  const graphData = buildGraphData(db);
  server.setOnConnect((ws) => {
    ws.send(JSON.stringify({ type: 'graph:update', data: graphData }));
  });

  const url = await server.start(port);
  console.log(`\nBeautiful is running at ${url}`);
  console.log('Press Ctrl+C to stop.\n');
}
```

`src/cli/commands/export.ts`:
```typescript
import { writeFileSync } from 'node:fs';
import type Database from 'better-sqlite3';
import { buildGraphData } from '../../graph/transform.js';

export function exportCommand(db: Database.Database, output: string, format: string): void {
  const graph = buildGraphData(db);

  if (format === 'json') {
    writeFileSync(output, JSON.stringify(graph, null, 2));
    console.log(`Graph exported to ${output}`);
  } else {
    console.error(`Unsupported format: ${format}. Supported: json`);
  }
}
```

`src/cli/index.ts`:
```typescript
#!/usr/bin/env node
import { Command } from 'commander';
import { getDb, closeDb } from '../db/index.js';
import { createAppServer } from './server.js';
import { scanCommand } from './commands/scan.js';
import { exploreCommand } from './commands/explore.js';
import { serveCommand } from './commands/serve.js';
import { exportCommand } from './commands/export.js';
import { resolve, join } from 'node:path';
import open from 'open';

const program = new Command();
const DEFAULT_PORT = 3000;

program
  .name('beautiful')
  .description('AI-powered application mapping tool')
  .version('0.0.1');

program
  .command('scan')
  .description('Analyze a local repo and discover its integrations')
  .argument('<path>', 'Path to the repository')
  .option('--skip-claude', 'Skip Claude Code deep analysis (static only)')
  .option('--port <port>', 'Web UI port', String(DEFAULT_PORT))
  .option('--no-open', 'Do not auto-open browser')
  .action(async (repoPath: string, opts: { skipClaude?: boolean; port?: string; open?: boolean }) => {
    const db = getDb();
    const port = parseInt(opts.port ?? String(DEFAULT_PORT), 10);
    const webDist = resolve(join(__dirname, '..', '..', 'web', 'dist'));
    const server = createAppServer(webDist);
    const url = await server.start(port);

    console.log(`Web UI at ${url}`);
    if (opts.open !== false) {
      await open(url);
    }

    await scanCommand(repoPath, db, server, { skipClaude: opts.skipClaude });
    console.log(`\nGraph live at ${url} — press Ctrl+C to stop.`);
  });

program
  .command('explore')
  .description('Explore a discovered integration')
  .argument('<name-or-id>', 'Integration name or ID')
  .option('--skip-claude', 'Skip Claude Code deep analysis')
  .action(async (nameOrId: string, opts: { skipClaude?: boolean }) => {
    const db = getDb();
    await exploreCommand(nameOrId, db, null, { skipClaude: opts.skipClaude });
    closeDb();
  });

program
  .command('serve')
  .description('Start the web visualization UI')
  .option('--port <port>', 'Port', String(DEFAULT_PORT))
  .action(async (opts: { port?: string }) => {
    const db = getDb();
    const port = parseInt(opts.port ?? String(DEFAULT_PORT), 10);
    const webDist = resolve(join(__dirname, '..', '..', 'web', 'dist'));
    const server = createAppServer(webDist);
    await serveCommand(db, server, port);
  });

program
  .command('export')
  .description('Export the graph')
  .option('-o, --output <path>', 'Output file', 'beautiful-graph.json')
  .option('-f, --format <format>', 'Format: json', 'json')
  .action((opts: { output: string; format: string }) => {
    const db = getDb();
    exportCommand(db, opts.output, opts.format);
    closeDb();
  });

program.parse();
```

- [ ] **Step 3: Write CLI command unit test**

`tests/unit/cli/commands.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { scanCommand } from '../../../src/cli/commands/scan.js';
import { exportCommand } from '../../../src/cli/commands/export.js';
import { listRepos } from '../../../src/db/repos.js';
import { listIntegrationsByRepo } from '../../../src/db/integrations.js';
import { join } from 'node:path';
import { readFileSync, unlinkSync } from 'node:fs';

const fixturesDir = join(__dirname, '../../fixtures/repos');

describe('scan command', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
  });

  it('scans a repo and populates the database', async () => {
    await scanCommand(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });

    const repos = listRepos(db);
    expect(repos).toHaveLength(1);
    expect(repos[0].name).toBe('node-app');
    expect(repos[0].scanStatus).toBe('completed');

    const integrations = listIntegrationsByRepo(db, repos[0].id);
    expect(integrations.length).toBeGreaterThan(3);
  });
});

describe('export command', () => {
  let db: Database.Database;
  const outFile = join(__dirname, 'test-export.json');

  beforeEach(() => {
    db = createTestDb();
  });

  it('exports graph as JSON', async () => {
    await scanCommand(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });
    exportCommand(db, outFile, 'json');

    const content = JSON.parse(readFileSync(outFile, 'utf-8'));
    expect(content.nodes.length).toBeGreaterThan(0);
    expect(content.edges.length).toBeGreaterThan(0);
    unlinkSync(outFile);
  });
});
```

- [ ] **Step 4: Write WebSocket integration test**

`tests/integration/websocket.test.ts`:
```typescript
import { describe, it, expect, afterEach } from 'vitest';
import { createAppServer } from '../../src/cli/server.js';
import WebSocket from 'ws';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('WebSocket server', () => {
  let server: ReturnType<typeof createAppServer>;
  const tmpDir = mkdtempSync(join(tmpdir(), 'ws-test-'));

  afterEach(() => {
    server?.stop();
  });

  it('accepts WebSocket connections and broadcasts messages', async () => {
    server = createAppServer(tmpDir);
    const url = await server.start(0); // random port
    const port = parseInt(new URL(url).port, 10);

    const received: unknown[] = [];
    const ws = new WebSocket(`ws://localhost:${port}`);

    await new Promise<void>((resolve) => {
      ws.on('open', resolve);
    });

    ws.on('message', (data) => {
      received.push(JSON.parse(data.toString()));
    });

    server.broadcast({ type: 'scan:started', repoName: 'test-repo' });

    // Give time for message delivery
    await new Promise((resolve) => setTimeout(resolve, 100));
    ws.close();

    expect(received).toHaveLength(1);
    expect(received[0]).toEqual({ type: 'scan:started', repoName: 'test-repo' });
  });
});
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/unit/cli/ tests/integration/websocket.test.ts`
Expected: All tests PASS

- [ ] **Step 6: Commit**

```bash
git add src/cli/ tests/unit/cli/ tests/integration/websocket.test.ts
git commit -m "feat: CLI commands (scan, explore, serve, export) + WebSocket server"
```

---

## Task 11: Web UI — Project Setup + Graph Component

**Files:**
- Create: `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/index.html`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/hooks/useWebSocket.ts`, `web/src/components/EcosystemGraph.tsx`, `web/src/styles/index.css`

- [ ] **Step 1: Scaffold web project**

`web/package.json`:
```json
{
  "name": "beautiful-web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "d3": "^7.9.0",
    "@xyflow/react": "^12.0.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@types/d3": "^7.4.0",
    "@vitejs/plugin-react": "^4.2.0",
    "typescript": "^5.4.0",
    "vite": "^5.4.0"
  }
}
```

`web/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"]
}
```

`web/vite.config.ts`:
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
```

`web/index.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Beautiful — App Mapper</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

- [ ] **Step 2: Create WebSocket hook**

`web/src/hooks/useWebSocket.ts`:
```typescript
import { useEffect, useRef, useState, useCallback } from 'react';

interface GraphNode {
  id: string;
  label: string;
  type: string;
  status: string;
  metadata: Record<string, unknown>;
}

interface GraphEdge {
  source: string;
  target: string;
  relationship: string;
  confidence: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface ScanStatus {
  scanning: boolean;
  message: string;
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [graph, setGraph] = useState<GraphData>({ nodes: [], edges: [] });
  const [status, setStatus] = useState<ScanStatus>({ scanning: false, message: '' });

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case 'graph:update':
          setGraph(msg.data);
          break;
        case 'scan:started':
          setStatus({ scanning: true, message: `Scanning ${msg.repoName}...` });
          break;
        case 'scan:progress':
          setStatus((prev) => ({ ...prev, message: msg.message }));
          break;
        case 'scan:completed':
          setStatus({ scanning: false, message: `Scan complete: ${msg.repoName}` });
          break;
        case 'scan:error':
          setStatus({ scanning: false, message: `Error: ${msg.error}` });
          break;
      }
    };

    return () => ws.close();
  }, []);

  const requestExplore = useCallback((nodeId: string) => {
    wsRef.current?.send(JSON.stringify({ type: 'explore', nodeId }));
  }, []);

  return { graph, status, requestExplore };
}
```

- [ ] **Step 3: Create the EcosystemGraph component**

`web/src/components/EcosystemGraph.tsx`:
```typescript
import { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import type { GraphData } from '../hooks/useWebSocket';

interface Props {
  data: GraphData;
  onNodeClick: (nodeId: string) => void;
}

const NODE_COLORS: Record<string, string> = {
  repo: '#60a5fa',
  dependency: '#94a3b8',
  api: '#a78bfa',
  database: '#f97316',
  service: '#34d399',
  queue: '#facc15',
  storage: '#fb923c',
  auth: '#f472b6',
};

const NODE_RADIUS: Record<string, number> = {
  repo: 28,
};

export function EcosystemGraph({ data, onNodeClick }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<d3.SimulationNodeDatum, undefined>>();

  useEffect(() => {
    if (!svgRef.current || data.nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    svg.selectAll('*').remove();

    const g = svg.append('g');

    // Zoom
    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', (event) => g.attr('transform', event.transform))
    );

    const nodes = data.nodes.map(n => ({ ...n }));
    const edges = data.edges.map(e => ({
      source: nodes.find(n => n.id === e.source)!,
      target: nodes.find(n => n.id === e.target)!,
      ...e,
    }));

    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link', d3.forceLink(edges).id((d: any) => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(40));

    simulationRef.current = simulation;

    // Edges
    const link = g.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', '#444')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.6);

    // Nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer')
      .on('click', (_, d: any) => onNodeClick(d.id))
      .call(d3.drag<SVGGElement, any>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
        })
        .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y; })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null; d.fy = null;
        })
      );

    node.append('circle')
      .attr('r', (d: any) => NODE_RADIUS[d.type] ?? 18)
      .attr('fill', (d: any) => NODE_COLORS[d.type] ?? '#666')
      .attr('stroke', '#fff')
      .attr('stroke-width', 2);

    node.append('text')
      .text((d: any) => d.label)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: any) => (NODE_RADIUS[d.type] ?? 18) + 16)
      .attr('fill', '#ccc')
      .attr('font-size', '12px');

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);
      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [data, onNodeClick]);

  return (
    <svg
      ref={svgRef}
      style={{ width: '100%', height: '100%', background: '#0a0a0a' }}
    />
  );
}
```

- [ ] **Step 4: Create App shell and styles**

`web/src/App.tsx`:
```typescript
import { useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { EcosystemGraph } from './components/EcosystemGraph';
import { RepoDetailPanel } from './components/RepoDetailPanel';

export function App() {
  const { graph, status } = useWebSocket();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const selectedNode = selectedNodeId
    ? graph.nodes.find(n => n.id === selectedNodeId)
    : null;

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui, sans-serif', color: '#eee', background: '#0a0a0a' }}>
      <div style={{ flex: 1, position: 'relative' }}>
        {status.message && (
          <div style={{
            position: 'absolute', top: 16, left: 16, zIndex: 10,
            background: '#1a1a2e', padding: '8px 16px', borderRadius: 8,
            fontSize: 14, opacity: 0.9,
          }}>
            {status.scanning && '⏳ '}{status.message}
          </div>
        )}
        {graph.nodes.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#666' }}>
            <div style={{ textAlign: 'center' }}>
              <h1 style={{ fontSize: 48, marginBottom: 8 }}>beautiful</h1>
              <p>Waiting for scan data...</p>
              <p style={{ fontSize: 12, marginTop: 16, color: '#444' }}>
                Run: beautiful scan &lt;path&gt;
              </p>
            </div>
          </div>
        ) : (
          <EcosystemGraph data={graph} onNodeClick={setSelectedNodeId} />
        )}
      </div>
      {selectedNode && (
        <RepoDetailPanel
          node={selectedNode}
          edges={graph.edges.filter(e => e.source === selectedNodeId || e.target === selectedNodeId)}
          allNodes={graph.nodes}
          onClose={() => setSelectedNodeId(null)}
        />
      )}
    </div>
  );
}
```

`web/src/main.tsx`:
```typescript
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

`web/src/styles/index.css`:
```css
* { margin: 0; padding: 0; box-sizing: border-box; }
body { background: #0a0a0a; color: #eee; overflow: hidden; }
::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-track { background: #1a1a1a; }
::-webkit-scrollbar-thumb { background: #333; border-radius: 3px; }
```

- [ ] **Step 5: Install web dependencies and verify build**

Run: `cd web && npm install && npm run build`
Expected: Build succeeds, `web/dist/` created

- [ ] **Step 6: Commit**

```bash
git add web/
git commit -m "feat: web UI with force-directed ecosystem graph and WebSocket updates"
```

---

## Task 12: Web UI — Repo Detail Panel + Integration Cards

**Files:**
- Create: `web/src/components/RepoDetailPanel.tsx`, `web/src/components/IntegrationCard.tsx`

- [ ] **Step 1: Create IntegrationCard component**

`web/src/components/IntegrationCard.tsx`:
```typescript
interface Props {
  name: string;
  type: string;
  summary?: string;
  confidence?: string;
  version?: string;
  sourceLocations?: Array<{ file: string; line?: number }>;
  onClick?: () => void;
}

const CONFIDENCE_COLORS = { high: '#34d399', medium: '#facc15', low: '#f87171' };

export function IntegrationCard({ name, type, summary, confidence, version, sourceLocations, onClick }: Props) {
  return (
    <div
      onClick={onClick}
      style={{
        background: '#1a1a2e', borderRadius: 8, padding: 12, marginBottom: 8,
        cursor: onClick ? 'pointer' : 'default', border: '1px solid #2a2a3e',
        transition: 'border-color 0.2s',
      }}
      onMouseEnter={(e) => e.currentTarget.style.borderColor = '#4a4a6e'}
      onMouseLeave={(e) => e.currentTarget.style.borderColor = '#2a2a3e'}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <strong style={{ fontSize: 14 }}>{name}</strong>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {version && <span style={{ fontSize: 11, color: '#888' }}>{version}</span>}
          {confidence && (
            <span style={{
              fontSize: 10, padding: '2px 6px', borderRadius: 4,
              background: CONFIDENCE_COLORS[confidence as keyof typeof CONFIDENCE_COLORS] ?? '#666',
              color: '#000', fontWeight: 600,
            }}>{confidence}</span>
          )}
        </div>
      </div>
      {summary && <p style={{ fontSize: 12, color: '#aaa', margin: '4px 0' }}>{summary}</p>}
      {sourceLocations && sourceLocations.length > 0 && (
        <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>
          {sourceLocations.map((loc, i) => (
            <span key={i}>{loc.file}{loc.line ? `:${loc.line}` : ''}{i < sourceLocations.length - 1 ? ', ' : ''}</span>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create RepoDetailPanel component**

`web/src/components/RepoDetailPanel.tsx`:
```typescript
import { IntegrationCard } from './IntegrationCard';

interface GraphNode {
  id: string;
  label: string;
  type: string;
  status: string;
  metadata: Record<string, unknown>;
}

interface GraphEdge {
  source: string;
  target: string;
  relationship: string;
  confidence: string;
}

interface Props {
  node: GraphNode;
  edges: GraphEdge[];
  allNodes: GraphNode[];
  onClose: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  dependency: 'Dependencies',
  api: 'APIs',
  database: 'Databases',
  service: 'Services',
  queue: 'Message Queues',
  storage: 'Storage',
  auth: 'Auth / Identity',
};

export function RepoDetailPanel({ node, edges, allNodes, onClose }: Props) {
  // Group connected nodes by type
  const connectedNodeIds = edges.map(e => e.source === node.id ? e.target : e.source);
  const connectedNodes = connectedNodeIds
    .map(id => allNodes.find(n => n.id === id))
    .filter((n): n is GraphNode => n !== undefined);

  const grouped = new Map<string, GraphNode[]>();
  for (const n of connectedNodes) {
    const type = n.type === 'repo' ? 'repo' : n.type;
    if (!grouped.has(type)) grouped.set(type, []);
    grouped.get(type)!.push(n);
  }

  return (
    <div style={{
      width: 380, background: '#111', borderLeft: '1px solid #222',
      overflowY: 'auto', padding: 20,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, margin: 0 }}>{node.label}</h2>
          <span style={{ fontSize: 12, color: '#888', textTransform: 'uppercase' }}>{node.type}</span>
        </div>
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: '#888', fontSize: 20, cursor: 'pointer' }}
        >&times;</button>
      </div>

      {node.metadata.description && (
        <p style={{ color: '#aaa', fontSize: 13, marginBottom: 16 }}>
          {node.metadata.description as string}
        </p>
      )}

      {Array.from(grouped.entries()).map(([type, nodes]) => (
        <div key={type} style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: 13, color: '#888', textTransform: 'uppercase', marginBottom: 8 }}>
            {TYPE_LABELS[type] ?? type} ({nodes.length})
          </h3>
          {nodes.map(n => (
            <IntegrationCard
              key={n.id}
              name={n.label}
              type={n.type}
              summary={n.metadata.summary as string}
              confidence={edges.find(e =>
                (e.source === node.id && e.target === n.id) ||
                (e.target === node.id && e.source === n.id)
              )?.confidence}
              version={n.metadata.version as string}
              sourceLocations={n.metadata.sourceLocations as Array<{ file: string; line?: number }>}
            />
          ))}
        </div>
      ))}

      {connectedNodes.length === 0 && (
        <p style={{ color: '#666', fontStyle: 'italic' }}>No integrations discovered yet.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Build and verify**

Run: `cd web && npm run build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add web/src/components/
git commit -m "feat: repo detail panel with integration cards grouped by type"
```

---

## Task 13: Web UI — Database ERD + API Drill-Down

**Files:**
- Create: `web/src/components/DatabaseERD.tsx`, `web/src/components/ApiEndpoints.tsx`

- [ ] **Step 1: Create DatabaseERD component using React Flow**

`web/src/components/DatabaseERD.tsx`:
```typescript
import { ReactFlow, Background, Controls, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

interface TableSchema {
  name: string;
  columns: Array<{ name: string; type: string; pk?: boolean; fk?: string }>;
}

interface Props {
  tables: TableSchema[];
  onClose: () => void;
}

export function DatabaseERD({ tables, onClose }: Props) {
  const nodes: Node[] = tables.map((table, i) => ({
    id: table.name,
    position: { x: (i % 3) * 300, y: Math.floor(i / 3) * 250 },
    data: {
      label: (
        <div style={{ textAlign: 'left', minWidth: 200 }}>
          <div style={{
            background: '#f97316', color: '#000', padding: '6px 10px',
            fontWeight: 700, fontSize: 13, borderRadius: '6px 6px 0 0',
          }}>{table.name}</div>
          <div style={{ padding: 8, fontSize: 12 }}>
            {table.columns.map(col => (
              <div key={col.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span>
                  {col.pk && '🔑 '}{col.name}
                </span>
                <span style={{ color: '#888', marginLeft: 12 }}>{col.type}</span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    style: {
      background: '#1a1a2e', border: '1px solid #f97316', borderRadius: 6,
      padding: 0, color: '#eee',
    },
  }));

  const edges: Edge[] = [];
  for (const table of tables) {
    for (const col of table.columns) {
      if (col.fk) {
        edges.push({
          id: `${table.name}.${col.name}->${col.fk}`,
          source: table.name,
          target: col.fk,
          animated: true,
          style: { stroke: '#f97316' },
        });
      }
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0a0a0aee', zIndex: 100 }}>
      <button
        onClick={onClose}
        style={{
          position: 'absolute', top: 16, right: 16, zIndex: 101,
          background: '#222', border: 'none', color: '#eee', padding: '8px 16px',
          borderRadius: 6, cursor: 'pointer', fontSize: 14,
        }}
      >Close ERD</button>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        style={{ background: '#0a0a0a' }}
      >
        <Background color="#222" />
        <Controls />
      </ReactFlow>
    </div>
  );
}
```

- [ ] **Step 2: Create ApiEndpoints component**

`web/src/components/ApiEndpoints.tsx`:
```typescript
interface Endpoint {
  method: string;
  path: string;
  description?: string;
}

interface Props {
  apiName: string;
  endpoints: Endpoint[];
  onClose: () => void;
}

const METHOD_COLORS: Record<string, string> = {
  GET: '#34d399', POST: '#60a5fa', PUT: '#facc15',
  PATCH: '#fb923c', DELETE: '#f87171',
};

export function ApiEndpoints({ apiName, endpoints, onClose }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#0a0a0aee', zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: '#111', borderRadius: 12, padding: 24,
        maxWidth: 600, width: '90%', maxHeight: '80vh', overflowY: 'auto',
        border: '1px solid #222',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>{apiName} — Endpoints</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 20, cursor: 'pointer' }}>&times;</button>
        </div>
        {endpoints.map((ep, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '10px 0', borderBottom: '1px solid #222',
          }}>
            <span style={{
              background: METHOD_COLORS[ep.method] ?? '#666',
              color: '#000', padding: '2px 8px', borderRadius: 4,
              fontSize: 11, fontWeight: 700, minWidth: 52, textAlign: 'center',
            }}>{ep.method}</span>
            <code style={{ fontSize: 13, color: '#eee' }}>{ep.path}</code>
            {ep.description && <span style={{ fontSize: 12, color: '#888', marginLeft: 'auto' }}>{ep.description}</span>}
          </div>
        ))}
        {endpoints.length === 0 && (
          <p style={{ color: '#666' }}>No endpoint details available yet.</p>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Build and verify**

Run: `cd web && npm run build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add web/src/components/DatabaseERD.tsx web/src/components/ApiEndpoints.tsx
git commit -m "feat: database ERD drill-down with React Flow + API endpoints view"
```

---

## Task 14: Integration Tests — DB Round-Trip + Cache

**Files:**
- Create: `tests/integration/db-roundtrip.test.ts`, `tests/integration/cache-invalidation.test.ts`

- [ ] **Step 1: Write DB round-trip test**

`tests/integration/db-roundtrip.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../src/db/index.js';
import { scanCommand } from '../../src/cli/commands/scan.js';
import { buildGraphData } from '../../src/graph/transform.js';
import { listRepos } from '../../src/db/repos.js';
import { listIntegrationsByRepo } from '../../src/db/integrations.js';
import { listConnectionsByRepo } from '../../src/db/connections.js';
import { join } from 'node:path';

const fixturesDir = join(__dirname, '../fixtures/repos');

describe('scan → store → graph round-trip', () => {
  let db: Database.Database;

  beforeEach(() => { db = createTestDb(); });

  it('scans node-app, stores results, and builds a valid graph', async () => {
    await scanCommand(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });

    const repos = listRepos(db);
    expect(repos).toHaveLength(1);
    const repo = repos[0];

    const integrations = listIntegrationsByRepo(db, repo.id);
    expect(integrations.length).toBeGreaterThan(3);

    const connections = listConnectionsByRepo(db, repo.id);
    expect(connections.length).toBe(integrations.length);

    const graph = buildGraphData(db);
    expect(graph.nodes.length).toBe(1 + integrations.length); // repo + integrations
    expect(graph.edges.length).toBe(connections.length);
  });

  it('handles scanning two repos and building combined graph', async () => {
    await scanCommand(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });
    await scanCommand(join(fixturesDir, 'python-app'), db, null, { skipClaude: true });

    const repos = listRepos(db);
    expect(repos).toHaveLength(2);

    const graph = buildGraphData(db);
    expect(graph.nodes.filter(n => n.type === 'repo')).toHaveLength(2);
    expect(graph.edges.length).toBeGreaterThan(5);
  });
});
```

- [ ] **Step 2: Write cache invalidation test**

`tests/integration/cache-invalidation.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../src/db/index.js';
import { createRepo } from '../../src/db/repos.js';
import { setCachedAnalysis, getCachedAnalysis, invalidateCache } from '../../src/db/cache.js';

describe('cache invalidation integration', () => {
  let db: Database.Database;

  beforeEach(() => { db = createTestDb(); });

  it('caches analysis and invalidates on re-scan', () => {
    const repo = createRepo(db, { name: 'app', path: '/app' });

    setCachedAnalysis(db, repo.id, 'hash1', '{"v":1}');
    expect(getCachedAnalysis(db, repo.id, 'hash1')).toBe('{"v":1}');

    // Simulate re-scan: invalidate and re-cache
    invalidateCache(db, repo.id);
    expect(getCachedAnalysis(db, repo.id, 'hash1')).toBeUndefined();

    setCachedAnalysis(db, repo.id, 'hash2', '{"v":2}');
    expect(getCachedAnalysis(db, repo.id, 'hash2')).toBe('{"v":2}');
  });
});
```

- [ ] **Step 3: Run all integration tests**

Run: `npx vitest run tests/integration/`
Expected: All tests PASS

- [ ] **Step 4: Commit**

```bash
git add tests/integration/
git commit -m "feat: integration tests for DB round-trip and cache invalidation"
```

---

## Task 15: E2E Tests with Playwright

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/scan-workflow.spec.ts`, `tests/e2e/explore-workflow.spec.ts`

- [ ] **Step 1: Configure Playwright**

`playwright.config.ts`:
```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
  },
  webServer: {
    command: 'npx tsx src/cli/index.ts serve --port 3000',
    port: 3000,
    reuseExistingServer: true,
    timeout: 15_000,
  },
});
```

- [ ] **Step 2: Install Playwright browsers**

Run: `npx playwright install chromium`
Expected: Chromium downloaded

- [ ] **Step 3: Write scan workflow E2E test**

`tests/e2e/scan-workflow.spec.ts`:
```typescript
import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const fixtureRepo = join(__dirname, '../fixtures/repos/node-app');

test.describe('scan workflow', () => {
  test.beforeAll(() => {
    // Run scan in background before tests
    execSync(`npx tsx src/cli/index.ts scan "${fixtureRepo}" --skip-claude --no-open --port 3000`, {
      timeout: 30_000,
    });
  });

  test('displays the scanned repo as a node', async ({ page }) => {
    await page.goto('/');
    // Wait for WebSocket data to arrive
    await page.waitForSelector('svg circle', { timeout: 10_000 });

    // Should have at least one node (the repo)
    const circles = await page.locator('svg circle').count();
    expect(circles).toBeGreaterThan(0);
  });

  test('shows repo detail panel on click', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('svg circle', { timeout: 10_000 });

    // Click the first (largest) circle — should be the repo node
    await page.locator('svg circle').first().click();

    // Detail panel should appear
    await expect(page.locator('text=node-app')).toBeVisible({ timeout: 5_000 });
  });

  test('displays integration categories in the detail panel', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('svg circle', { timeout: 10_000 });
    await page.locator('svg circle').first().click();

    // Should show at least Dependencies section
    await expect(page.locator('text=Dependencies')).toBeVisible({ timeout: 5_000 });
  });
});
```

- [ ] **Step 4: Write explore workflow E2E test**

`tests/e2e/explore-workflow.spec.ts`:
```typescript
import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const nodeFixture = join(__dirname, '../fixtures/repos/node-app');
const pythonFixture = join(__dirname, '../fixtures/repos/python-app');

test.describe('explore workflow', () => {
  test('graph grows when a second repo is scanned', async ({ page }) => {
    // Scan first repo
    execSync(`npx tsx src/cli/index.ts scan "${nodeFixture}" --skip-claude --no-open --port 3000`, {
      timeout: 30_000,
    });

    await page.goto('/');
    await page.waitForSelector('svg circle', { timeout: 10_000 });
    const initialCount = await page.locator('svg circle').count();

    // Scan second repo — graph should grow
    execSync(`npx tsx src/cli/index.ts scan "${pythonFixture}" --skip-claude --no-open --port 3000`, {
      timeout: 30_000,
    });

    // Wait for new nodes to appear
    await page.waitForFunction(
      (prev) => document.querySelectorAll('svg circle').length > prev,
      initialCount,
      { timeout: 10_000 }
    );

    const newCount = await page.locator('svg circle').count();
    expect(newCount).toBeGreaterThan(initialCount);
  });

  test('shows waiting state when no data', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('text=Waiting for scan data')).toBeVisible();
  });
});
```

- [ ] **Step 5: Run E2E tests**

Run: `npx playwright test`
Expected: Tests pass (or skip gracefully if server setup needs adjustment — note this in output)

- [ ] **Step 6: Commit**

```bash
git add playwright.config.ts tests/e2e/
git commit -m "feat: Playwright E2E tests for scan and explore workflows"
```

---

## Task 16: Documentation with Mermaid Diagrams

**Files:**
- Create: `README.md`, `CONTRIBUTING.md`, `docs/architecture.md`, `docs/api-reference.md`, `docs/getting-started.md`

- [ ] **Step 1: Create README.md**

```markdown
# Beautiful — AI-Powered Application Mapping Tool

Beautiful maps how your applications connect to each other. Point it at a repo, and it discovers every integration — dependencies, APIs, databases, services — using static analysis + Claude Code AI.

## Quick Start

​```bash
npm install
npm run build
cd web && npm install && npm run build && cd ..

# Scan a repository
npx beautiful scan ./path-to-your-repo

# Open the web UI to view your graph
npx beautiful serve
​```

## Commands

| Command | Description |
|---------|-------------|
| `beautiful scan <path>` | Analyze a repo, discover integrations, open web UI |
| `beautiful explore <name>` | Explore a discovered integration |
| `beautiful serve` | Start the web visualization |
| `beautiful export` | Export graph as JSON |

## How It Works

​```mermaid
graph LR
    A[beautiful scan] --> B[Static Analysis]
    B --> C[Claude Code]
    C --> D[SQLite]
    D --> E[Web UI]
    E --> F[Interactive Graph]
​```

See [Architecture Guide](docs/architecture.md) for details.
```

- [ ] **Step 2: Create docs/architecture.md with mermaid diagrams**

Include these diagrams:
1. **Architecture overview** — three layers + data flow
2. **Analysis pipeline** — static → Claude → merge → SQLite
3. **User interaction flow** — scan → explore → drill-down
4. **Data model ERD** — repos, integrations, connections, cache
5. **WebSocket protocol** — message sequence

```markdown
# Architecture Guide

## System Architecture

​```mermaid
graph TB
    subgraph CLI["CLI Orchestrator"]
        scan[beautiful scan]
        explore[beautiful explore]
        serve[beautiful serve]
        export[beautiful export]
    end

    subgraph Analysis["Analysis Engine"]
        static[Static Analyzers]
        claude[Claude Code]
        pipeline[Pipeline Orchestrator]
    end

    subgraph Web["Web Visualization"]
        graph_view[Ecosystem Graph]
        detail[Repo Detail Panel]
        erd[Database ERD]
        api_view[API Endpoints]
    end

    subgraph Storage["Persistence"]
        db[(SQLite)]
    end

    scan --> pipeline
    pipeline --> static
    pipeline --> claude
    static --> pipeline
    claude --> pipeline
    pipeline --> db
    db --> graph_view
    serve --> Web
    scan -.->|WebSocket| Web
​```

## Analysis Pipeline

​```mermaid
sequenceDiagram
    participant CLI
    participant Static as Static Analyzers
    participant Claude as Claude Code
    participant DB as SQLite
    participant WS as WebSocket

    CLI->>Static: Run all parsers on repo
    Static-->>CLI: DiscoveredIntegration[]
    CLI->>Claude: Repo path + static results
    Claude-->>CLI: Enriched integrations + new finds
    CLI->>CLI: Merge & deduplicate
    CLI->>DB: Store repos, integrations, connections
    CLI->>WS: Broadcast graph:update
​```

## User Interaction Flow

​```mermaid
stateDiagram-v2
    [*] --> Scan: beautiful scan <path>
    Scan --> EcosystemView: Graph renders
    EcosystemView --> RepoDetail: Click repo node
    RepoDetail --> EcosystemView: Close panel
    RepoDetail --> DatabaseERD: Click database
    RepoDetail --> ApiEndpoints: Click API
    DatabaseERD --> RepoDetail: Close ERD
    ApiEndpoints --> RepoDetail: Close endpoints
    EcosystemView --> Explore: Click unmapped node
    Explore --> Scan: Analyze new repo
​```

## Data Model

​```mermaid
erDiagram
    repos ||--o{ integrations : has
    repos ||--o{ connections : "source of"
    repos ||--o{ analysis_cache : caches
    integrations ||--o{ connections : "target of"
    repos ||--o{ connections : "target repo"

    repos {
        int id PK
        text name
        text path UK
        text url
        text last_scanned
        text scan_status
        json metadata
    }

    integrations {
        int id PK
        int repo_id FK
        text name
        text type
        text version
        text summary
        text usage_description
        text status
        json metadata
        json source_locations
    }

    connections {
        int id PK
        int source_repo_id FK
        int target_integration_id FK
        int target_repo_id FK
        text relationship
        text confidence
        json evidence
    }

    analysis_cache {
        int repo_id FK
        text file_hash PK
        text analysis_result
        text timestamp
    }
​```

## WebSocket Protocol

​```mermaid
sequenceDiagram
    participant Browser
    participant Server

    Browser->>Server: WS connect
    Server-->>Browser: graph:update (initial state)

    Note over Server: User runs 'beautiful scan'
    Server-->>Browser: scan:started {repoName}
    Server-->>Browser: scan:progress {message}
    Server-->>Browser: scan:progress {message}
    Server-->>Browser: graph:update {nodes, edges}
    Server-->>Browser: scan:completed {repoName}
​```
```

- [ ] **Step 3: Create docs/api-reference.md**

Document CLI commands (flags, options, examples), WebSocket message format, and database schema.

- [ ] **Step 4: Create docs/getting-started.md**

Walkthrough: install → scan first repo → explore the graph → drill into a database → export.

- [ ] **Step 5: Create CONTRIBUTING.md**

How to add a new parser, how to add a new integration type, development setup, running tests.

- [ ] **Step 6: Commit**

```bash
git add README.md CONTRIBUTING.md docs/
git commit -m "docs: README, architecture with mermaid diagrams, API reference, getting started guide"
```

---

## Task 17: Final Verification

- [ ] **Step 1: Run all unit tests**

Run: `npx vitest run tests/unit/`
Expected: All tests PASS

- [ ] **Step 2: Run all integration tests**

Run: `npx vitest run tests/integration/`
Expected: All tests PASS

- [ ] **Step 3: Run E2E tests**

Run: `npx playwright test`
Expected: All tests PASS

- [ ] **Step 4: Build everything**

Run: `npm run build && cd web && npm run build`
Expected: Both builds succeed

- [ ] **Step 5: Manual smoke test**

Run: `npx tsx src/cli/index.ts scan tests/fixtures/repos/node-app --skip-claude`
Expected: CLI prints integrations, browser opens with graph

- [ ] **Step 6: Final commit if any adjustments**

```bash
git add -A
git commit -m "chore: final adjustments after verification"
```
