import Database from 'better-sqlite3';
import type { AnalysisCacheEntry } from '../types.js';

interface CacheRow {
  repo_id: number;
  file_hash: string;
  analysis_result: string;
  timestamp: string;
}

function rowToEntry(row: CacheRow): AnalysisCacheEntry {
  return {
    repoId: row.repo_id,
    fileHash: row.file_hash,
    analysisResult: row.analysis_result,
    timestamp: row.timestamp,
  };
}

export function getCachedAnalysis(
  db: Database.Database,
  repoId: number,
  fileHash: string
): AnalysisCacheEntry | undefined {
  const stmt = db.prepare(
    'SELECT * FROM analysis_cache WHERE repo_id = ? AND file_hash = ?'
  );
  const row = stmt.get(repoId, fileHash) as CacheRow | undefined;
  return row ? rowToEntry(row) : undefined;
}

export function setCachedAnalysis(
  db: Database.Database,
  repoId: number,
  fileHash: string,
  analysisResult: string
): AnalysisCacheEntry {
  const stmt = db.prepare(`
    INSERT INTO analysis_cache (repo_id, file_hash, analysis_result, timestamp)
    VALUES (@repoId, @fileHash, @analysisResult, datetime('now'))
    ON CONFLICT(repo_id, file_hash) DO UPDATE SET
      analysis_result = excluded.analysis_result,
      timestamp = excluded.timestamp
  `);
  stmt.run({ repoId, fileHash, analysisResult });
  return getCachedAnalysis(db, repoId, fileHash)!;
}

export function invalidateCache(db: Database.Database, repoId: number): void {
  const stmt = db.prepare('DELETE FROM analysis_cache WHERE repo_id = ?');
  stmt.run(repoId);
}
