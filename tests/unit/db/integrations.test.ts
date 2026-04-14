import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import {
  createIntegration,
  getIntegration,
  listIntegrationsByRepo,
  listIntegrationsByType,
  updateIntegrationStatus,
} from '../../../src/db/integrations.js';

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('integrations', () => {
  it('creates and retrieves an integration', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: 'postgres',
      type: 'database',
      version: '14.0',
      sourceLocations: [{ file: 'src/db.ts', line: 10 }],
    });

    expect(integration.id).toBeTypeOf('number');
    expect(integration.repoId).toBe(repo.id);
    expect(integration.name).toBe('postgres');
    expect(integration.type).toBe('database');
    expect(integration.version).toBe('14.0');
    expect(integration.status).toBe('discovered');
    expect(integration.sourceLocations).toEqual([{ file: 'src/db.ts', line: 10 }]);

    const fetched = getIntegration(db, integration.id);
    expect(fetched).toEqual(integration);
  });

  it('lists integrations by repo', () => {
    const repo1 = createRepo(db, { name: 'svc-1', path: '/repos/svc-1' });
    const repo2 = createRepo(db, { name: 'svc-2', path: '/repos/svc-2' });
    createIntegration(db, { repoId: repo1.id, name: 'redis', type: 'service' });
    createIntegration(db, { repoId: repo1.id, name: 'postgres', type: 'database' });
    createIntegration(db, { repoId: repo2.id, name: 'kafka', type: 'queue' });

    const repo1Integrations = listIntegrationsByRepo(db, repo1.id);
    expect(repo1Integrations).toHaveLength(2);
    expect(repo1Integrations.map((i) => i.name)).toEqual(['redis', 'postgres']);

    const repo2Integrations = listIntegrationsByRepo(db, repo2.id);
    expect(repo2Integrations).toHaveLength(1);
    expect(repo2Integrations[0].name).toBe('kafka');
  });

  it('filters integrations by type', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    createIntegration(db, { repoId: repo.id, name: 'postgres', type: 'database' });
    createIntegration(db, { repoId: repo.id, name: 'mysql', type: 'database' });
    createIntegration(db, { repoId: repo.id, name: 'redis', type: 'service' });

    const dbIntegrations = listIntegrationsByType(db, 'database');
    expect(dbIntegrations).toHaveLength(2);
    expect(dbIntegrations.map((i) => i.name)).toEqual(['postgres', 'mysql']);

    const serviceIntegrations = listIntegrationsByType(db, 'service');
    expect(serviceIntegrations).toHaveLength(1);
    expect(serviceIntegrations[0].name).toBe('redis');
  });

  it('updates integration status', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: 'postgres',
      type: 'database',
    });
    expect(integration.status).toBe('discovered');

    const updated = updateIntegrationStatus(db, integration.id, 'analyzed');
    expect(updated!.status).toBe('analyzed');
  });
});
