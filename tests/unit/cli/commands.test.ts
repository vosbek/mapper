import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { join } from 'node:path';
import { existsSync, unlinkSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { listIntegrationsByRepo } from '../../../src/db/integrations.js';
import { listConnectionsByRepo } from '../../../src/db/connections.js';
import { listRepos } from '../../../src/db/repos.js';
import { runScan } from '../../../src/cli/commands/scan.js';
import { runExport } from '../../../src/cli/commands/export.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixturesPath = join(__dirname, '../../fixtures/repos');
const nodeAppPath = join(fixturesPath, 'node-app');

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('scan command', () => {
  it('populates DB with repo, integrations, and connections for node-app', async () => {
    await runScan(nodeAppPath, db, null, { skipClaude: true });

    const repos = listRepos(db);
    expect(repos).toHaveLength(1);
    expect(repos[0].name).toBe('node-app');
    expect(repos[0].scanStatus).toBe('completed');

    const integrations = listIntegrationsByRepo(db, repos[0].id);
    expect(integrations.length).toBeGreaterThan(0);

    const connections = listConnectionsByRepo(db, repos[0].id);
    expect(connections.length).toBeGreaterThan(0);
    expect(connections.length).toBe(integrations.length);
  });

  it('sets correct relationships based on integration type', async () => {
    await runScan(nodeAppPath, db, null, { skipClaude: true });

    const repos = listRepos(db);
    const integrations = listIntegrationsByRepo(db, repos[0].id);
    const connections = listConnectionsByRepo(db, repos[0].id);

    // Build a map from integration id to connection
    const connMap = new Map(connections.map((c) => [c.targetIntegrationId, c]));

    for (const integration of integrations) {
      const conn = connMap.get(integration.id);
      expect(conn).toBeDefined();

      if (integration.type === 'database') {
        expect(conn!.relationship).toBe('reads_from');
      } else if (integration.type === 'api') {
        expect(conn!.relationship).toBe('calls_api');
      } else if (integration.type === 'auth') {
        expect(conn!.relationship).toBe('authenticates_with');
      } else if (integration.type === 'queue') {
        expect(conn!.relationship).toBe('publishes_to');
      } else if (integration.type === 'storage') {
        expect(conn!.relationship).toBe('writes_to');
      } else {
        expect(conn!.relationship).toBe('depends_on');
      }
    }
  });

  it('creates repo if not exists, reuses if already exists', async () => {
    await runScan(nodeAppPath, db, null, { skipClaude: true });
    const repos1 = listRepos(db);
    expect(repos1).toHaveLength(1);

    // Second scan should reuse the same repo
    await runScan(nodeAppPath, db, null, { skipClaude: true });
    const repos2 = listRepos(db);
    expect(repos2).toHaveLength(1);
  });
});

describe('export command', () => {
  const outputPath = join(__dirname, 'test-export-output.json');

  afterEach(() => {
    if (existsSync(outputPath)) {
      unlinkSync(outputPath);
    }
  });

  it('exports valid JSON graph data', async () => {
    await runScan(nodeAppPath, db, null, { skipClaude: true });

    runExport(db, { output: outputPath, format: 'json' });

    expect(existsSync(outputPath)).toBe(true);

    const content = readFileSync(outputPath, 'utf-8');
    const parsed = JSON.parse(content);

    expect(parsed).toHaveProperty('nodes');
    expect(parsed).toHaveProperty('edges');
    expect(Array.isArray(parsed.nodes)).toBe(true);
    expect(Array.isArray(parsed.edges)).toBe(true);
    expect(parsed.nodes.length).toBeGreaterThan(0);
  });

  it('exports empty graph when DB has no data', () => {
    runExport(db, { output: outputPath, format: 'json' });

    expect(existsSync(outputPath)).toBe(true);

    const content = readFileSync(outputPath, 'utf-8');
    const parsed = JSON.parse(content);

    expect(parsed.nodes).toEqual([]);
    expect(parsed.edges).toEqual([]);
  });
});
