import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../src/db/index.js';
import { runScan } from '../../src/cli/commands/scan.js';
import { buildGraphData } from '../../src/graph/transform.js';
import { listRepos } from '../../src/db/repos.js';
import { listIntegrationsByRepo } from '../../src/db/integrations.js';
import { listConnectionsByRepo } from '../../src/db/connections.js';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixturesDir = join(__dirname, '../fixtures/repos');

describe('scan → store → graph round-trip', () => {
  let db: Database.Database;
  beforeEach(() => { db = createTestDb(); });

  it('scans node-app, stores results, and builds a valid graph', async () => {
    await runScan(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });
    const repos = listRepos(db);
    expect(repos).toHaveLength(1);
    const repo = repos[0];
    const integrations = listIntegrationsByRepo(db, repo.id);
    expect(integrations.length).toBeGreaterThan(3);
    const connections = listConnectionsByRepo(db, repo.id);
    expect(connections.length).toBe(integrations.length);
    const graph = buildGraphData(db);
    expect(graph.nodes.length).toBe(1 + integrations.length);
    expect(graph.edges.length).toBe(connections.length);
  });

  it('handles scanning two repos and building combined graph', async () => {
    await runScan(join(fixturesDir, 'node-app'), db, null, { skipClaude: true });
    await runScan(join(fixturesDir, 'python-app'), db, null, { skipClaude: true });
    const repos = listRepos(db);
    expect(repos).toHaveLength(2);
    const graph = buildGraphData(db);
    expect(graph.nodes.filter(n => n.type === 'repo')).toHaveLength(2);
    expect(graph.edges.length).toBeGreaterThan(5);
  });
});
