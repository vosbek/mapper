import Database from 'better-sqlite3';
import type { Repo, ScanStatus } from '../types.js';

interface RepoRow {
  id: number;
  name: string;
  path: string;
  url: string | null;
  last_scanned: string | null;
  scan_status: string;
  metadata: string;
}

function rowToRepo(row: RepoRow): Repo {
  return {
    id: row.id,
    name: row.name,
    path: row.path,
    url: row.url ?? undefined,
    lastScanned: row.last_scanned ?? undefined,
    scanStatus: row.scan_status as ScanStatus,
    metadata: JSON.parse(row.metadata),
  };
}

export interface CreateRepoInput {
  name: string;
  path: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

export function createRepo(db: Database.Database, input: CreateRepoInput): Repo {
  const stmt = db.prepare(`
    INSERT INTO repos (name, path, url, metadata)
    VALUES (@name, @path, @url, @metadata)
  `);
  const result = stmt.run({
    name: input.name,
    path: input.path,
    url: input.url ?? null,
    metadata: JSON.stringify(input.metadata ?? {}),
  });
  return getRepo(db, result.lastInsertRowid as number)!;
}

export function getRepo(db: Database.Database, id: number): Repo | undefined {
  const stmt = db.prepare('SELECT * FROM repos WHERE id = ?');
  const row = stmt.get(id) as RepoRow | undefined;
  return row ? rowToRepo(row) : undefined;
}

export function getRepoByPath(db: Database.Database, path: string): Repo | undefined {
  const stmt = db.prepare('SELECT * FROM repos WHERE path = ?');
  const row = stmt.get(path) as RepoRow | undefined;
  return row ? rowToRepo(row) : undefined;
}

export function listRepos(db: Database.Database): Repo[] {
  const stmt = db.prepare('SELECT * FROM repos ORDER BY id');
  const rows = stmt.all() as RepoRow[];
  return rows.map(rowToRepo);
}

export function updateScanStatus(
  db: Database.Database,
  id: number,
  status: ScanStatus,
  lastScanned?: string
): Repo | undefined {
  const stmt = db.prepare(`
    UPDATE repos
    SET scan_status = @status, last_scanned = @lastScanned
    WHERE id = @id
  `);
  stmt.run({
    id,
    status,
    lastScanned: lastScanned ?? null,
  });
  return getRepo(db, id);
}
