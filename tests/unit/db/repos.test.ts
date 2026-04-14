import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo, getRepo, getRepoByPath, listRepos, updateScanStatus } from '../../../src/db/repos.js';

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('repos', () => {
  it('creates and retrieves a repo', () => {
    const repo = createRepo(db, { name: 'my-service', path: '/projects/my-service' });
    expect(repo.id).toBeTypeOf('number');
    expect(repo.name).toBe('my-service');
    expect(repo.path).toBe('/projects/my-service');
    expect(repo.scanStatus).toBe('pending');
    expect(repo.metadata).toEqual({});

    const fetched = getRepo(db, repo.id);
    expect(fetched).toEqual(repo);
  });

  it('finds repo by path', () => {
    createRepo(db, { name: 'svc-a', path: '/repos/svc-a' });
    const found = getRepoByPath(db, '/repos/svc-a');
    expect(found).toBeDefined();
    expect(found!.name).toBe('svc-a');
  });

  it('returns undefined for missing repo', () => {
    expect(getRepo(db, 9999)).toBeUndefined();
    expect(getRepoByPath(db, '/does/not/exist')).toBeUndefined();
  });

  it('lists all repos', () => {
    createRepo(db, { name: 'svc-1', path: '/repos/svc-1' });
    createRepo(db, { name: 'svc-2', path: '/repos/svc-2' });
    createRepo(db, { name: 'svc-3', path: '/repos/svc-3' });
    const repos = listRepos(db);
    expect(repos).toHaveLength(3);
    expect(repos.map((r) => r.name)).toEqual(['svc-1', 'svc-2', 'svc-3']);
  });

  it('updates scan status', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    expect(repo.scanStatus).toBe('pending');

    const updated = updateScanStatus(db, repo.id, 'completed', '2024-01-01T00:00:00Z');
    expect(updated!.scanStatus).toBe('completed');
    expect(updated!.lastScanned).toBe('2024-01-01T00:00:00Z');
  });

  it('rejects duplicate paths', () => {
    createRepo(db, { name: 'svc', path: '/repos/svc' });
    expect(() => createRepo(db, { name: 'svc-copy', path: '/repos/svc' })).toThrow();
  });
});
