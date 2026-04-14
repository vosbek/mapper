import { createAppServer } from '../../src/cli/server.js';
import { runServe } from '../../src/cli/commands/serve.js';
import { runScan } from '../../src/cli/commands/scan.js';
import { createTestDb } from '../../src/db/index.js';
import { join, dirname } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import type Database from 'better-sqlite3';
import type { AppServer } from '../../src/cli/server.js';

// Use import.meta.url for ESM-compatible __dirname
const __dirname = dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');

export const FIXTURES_DIR = join(__dirname, '../fixtures/repos');

export interface TestServer {
  url: string;
  port: number;
  db: Database.Database;
  server: AppServer;
  cleanup: () => void;
}

/**
 * Start a test server with its own in-memory-like DB.
 * Uses createTestDb() (in-memory) — the server process stays alive so the
 * browser can connect, and graph data is pushed via WebSocket on every scan.
 */
export async function startTestServer(): Promise<TestServer> {
  // Use createTestDb for an isolated in-memory DB per test suite
  const db = createTestDb();

  const webDistPath = join(__dirname, '../../web/dist');
  const server = createAppServer(webDistPath);

  // Wire up the serve logic (sends graph:update on connect)
  const url = await runServe(db, server, { port: 0 });

  const port = Number(new URL(url).port);

  const cleanup = () => {
    server.stop();
    db.close();
  };

  return { url, port, db, server, cleanup };
}

/**
 * Scan a fixture repo using the given DB and server.
 * skipClaude=true to avoid needing an API key in tests.
 */
export async function scanFixture(
  repoName: string,
  db: Database.Database,
  server: AppServer
): Promise<void> {
  const repoPath = join(FIXTURES_DIR, repoName);
  await runScan(repoPath, db, server, { skipClaude: true });
}
