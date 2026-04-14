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
    expect(getCachedAnalysis(db, repo.id, 'hash1')?.analysisResult).toBe('{"v":1}');
    invalidateCache(db, repo.id);
    expect(getCachedAnalysis(db, repo.id, 'hash1')).toBeUndefined();
    setCachedAnalysis(db, repo.id, 'hash2', '{"v":2}');
    expect(getCachedAnalysis(db, repo.id, 'hash2')?.analysisResult).toBe('{"v":2}');
  });
});
