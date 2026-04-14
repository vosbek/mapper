import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { createIntegration } from '../../../src/db/integrations.js';
import {
  createConnection,
  listConnectionsByRepo,
  listRepoToRepoConnections,
} from '../../../src/db/connections.js';

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('connections', () => {
  it('creates repo→integration connection', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: 'postgres',
      type: 'database',
    });

    const conn = createConnection(db, {
      sourceRepoId: repo.id,
      targetIntegrationId: integration.id,
      relationship: 'reads_from',
      confidence: 'high',
      evidence: { file: 'src/db.ts' },
    });

    expect(conn.id).toBeTypeOf('number');
    expect(conn.sourceRepoId).toBe(repo.id);
    expect(conn.targetIntegrationId).toBe(integration.id);
    expect(conn.targetRepoId).toBeUndefined();
    expect(conn.relationship).toBe('reads_from');
    expect(conn.confidence).toBe('high');
    expect(conn.evidence).toEqual({ file: 'src/db.ts' });
  });

  it('creates repo→repo connection', () => {
    const repoA = createRepo(db, { name: 'svc-a', path: '/repos/svc-a' });
    const repoB = createRepo(db, { name: 'svc-b', path: '/repos/svc-b' });

    const conn = createConnection(db, {
      sourceRepoId: repoA.id,
      targetRepoId: repoB.id,
      relationship: 'calls_api',
      confidence: 'medium',
    });

    expect(conn.sourceRepoId).toBe(repoA.id);
    expect(conn.targetRepoId).toBe(repoB.id);
    expect(conn.targetIntegrationId).toBeUndefined();
    expect(conn.relationship).toBe('calls_api');
  });

  it('lists connections by repo', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const otherRepo = createRepo(db, { name: 'other', path: '/repos/other' });
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: 'redis',
      type: 'service',
    });

    createConnection(db, {
      sourceRepoId: repo.id,
      targetIntegrationId: integration.id,
      relationship: 'writes_to',
    });
    createConnection(db, {
      sourceRepoId: repo.id,
      targetRepoId: otherRepo.id,
      relationship: 'calls_api',
    });
    // connection from a different repo - should not appear
    createConnection(db, {
      sourceRepoId: otherRepo.id,
      targetRepoId: repo.id,
      relationship: 'calls_api',
    });

    const conns = listConnectionsByRepo(db, repo.id);
    expect(conns).toHaveLength(2);
    expect(conns.every((c) => c.sourceRepoId === repo.id)).toBe(true);
  });

  it('lists repo-to-repo connections', () => {
    const repoA = createRepo(db, { name: 'svc-a', path: '/repos/svc-a' });
    const repoB = createRepo(db, { name: 'svc-b', path: '/repos/svc-b' });
    const integration = createIntegration(db, {
      repoId: repoA.id,
      name: 'postgres',
      type: 'database',
    });

    createConnection(db, {
      sourceRepoId: repoA.id,
      targetRepoId: repoB.id,
      relationship: 'calls_api',
    });
    createConnection(db, {
      sourceRepoId: repoA.id,
      targetIntegrationId: integration.id,
      relationship: 'reads_from',
    });

    const repoToRepo = listRepoToRepoConnections(db, repoA.id);
    expect(repoToRepo).toHaveLength(1);
    expect(repoToRepo[0].targetRepoId).toBe(repoB.id);
  });
});
