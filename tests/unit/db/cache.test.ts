import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { getCachedAnalysis, setCachedAnalysis, invalidateCache } from '../../../src/db/cache.js';

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('cache', () => {
  it('stores and retrieves cached analysis', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const result = JSON.stringify({ integrations: ['postgres'] });

    const entry = setCachedAnalysis(db, repo.id, 'abc123', result);
    expect(entry.repoId).toBe(repo.id);
    expect(entry.fileHash).toBe('abc123');
    expect(entry.analysisResult).toBe(result);
    expect(entry.timestamp).toBeTruthy();

    const fetched = getCachedAnalysis(db, repo.id, 'abc123');
    expect(fetched).toEqual(entry);
  });

  it('returns undefined for cache miss', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    const result = getCachedAnalysis(db, repo.id, 'nonexistent-hash');
    expect(result).toBeUndefined();
  });

  it('invalidates cache for a repo', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    setCachedAnalysis(db, repo.id, 'hash1', 'result1');
    setCachedAnalysis(db, repo.id, 'hash2', 'result2');

    expect(getCachedAnalysis(db, repo.id, 'hash1')).toBeDefined();
    expect(getCachedAnalysis(db, repo.id, 'hash2')).toBeDefined();

    invalidateCache(db, repo.id);

    expect(getCachedAnalysis(db, repo.id, 'hash1')).toBeUndefined();
    expect(getCachedAnalysis(db, repo.id, 'hash2')).toBeUndefined();
  });

  it('overwrites existing cache entry', () => {
    const repo = createRepo(db, { name: 'svc', path: '/repos/svc' });
    setCachedAnalysis(db, repo.id, 'hash1', 'original result');
    const updated = setCachedAnalysis(db, repo.id, 'hash1', 'updated result');

    expect(updated.analysisResult).toBe('updated result');

    const fetched = getCachedAnalysis(db, repo.id, 'hash1');
    expect(fetched!.analysisResult).toBe('updated result');
  });
});
