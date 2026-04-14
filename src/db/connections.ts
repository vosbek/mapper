import Database from 'better-sqlite3';
import type { Connection, ConnectionRelationship, Confidence } from '../types.js';

interface ConnectionRow {
  id: number;
  source_repo_id: number;
  target_integration_id: number | null;
  target_repo_id: number | null;
  relationship: string;
  confidence: string;
  evidence: string;
}

function rowToConnection(row: ConnectionRow): Connection {
  return {
    id: row.id,
    sourceRepoId: row.source_repo_id,
    targetIntegrationId: row.target_integration_id ?? undefined,
    targetRepoId: row.target_repo_id ?? undefined,
    relationship: row.relationship as ConnectionRelationship,
    confidence: row.confidence as Confidence,
    evidence: JSON.parse(row.evidence),
  };
}

export interface CreateConnectionInput {
  sourceRepoId: number;
  targetIntegrationId?: number;
  targetRepoId?: number;
  relationship: ConnectionRelationship;
  confidence?: Confidence;
  evidence?: Record<string, unknown>;
}

export function createConnection(
  db: Database.Database,
  input: CreateConnectionInput
): Connection {
  const stmt = db.prepare(`
    INSERT INTO connections (source_repo_id, target_integration_id, target_repo_id, relationship, confidence, evidence)
    VALUES (@sourceRepoId, @targetIntegrationId, @targetRepoId, @relationship, @confidence, @evidence)
  `);
  const result = stmt.run({
    sourceRepoId: input.sourceRepoId,
    targetIntegrationId: input.targetIntegrationId ?? null,
    targetRepoId: input.targetRepoId ?? null,
    relationship: input.relationship,
    confidence: input.confidence ?? 'medium',
    evidence: JSON.stringify(input.evidence ?? {}),
  });
  const id = result.lastInsertRowid as number;
  const row = db.prepare('SELECT * FROM connections WHERE id = ?').get(id) as ConnectionRow;
  return rowToConnection(row);
}

export function listConnectionsByRepo(
  db: Database.Database,
  repoId: number
): Connection[] {
  const stmt = db.prepare(
    'SELECT * FROM connections WHERE source_repo_id = ? ORDER BY id'
  );
  const rows = stmt.all(repoId) as ConnectionRow[];
  return rows.map(rowToConnection);
}

export function listRepoToRepoConnections(
  db: Database.Database,
  repoId: number
): Connection[] {
  const stmt = db.prepare(`
    SELECT * FROM connections
    WHERE source_repo_id = ? AND target_repo_id IS NOT NULL
    ORDER BY id
  `);
  const rows = stmt.all(repoId) as ConnectionRow[];
  return rows.map(rowToConnection);
}
