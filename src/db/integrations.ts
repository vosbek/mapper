import Database from 'better-sqlite3';
import type { Integration, IntegrationType, IntegrationStatus, SourceLocation } from '../types.js';

interface IntegrationRow {
  id: number;
  repo_id: number;
  name: string;
  type: string;
  version: string | null;
  summary: string | null;
  usage_description: string | null;
  status: string;
  metadata: string;
  source_locations: string;
}

function rowToIntegration(row: IntegrationRow): Integration {
  return {
    id: row.id,
    repoId: row.repo_id,
    name: row.name,
    type: row.type as IntegrationType,
    version: row.version ?? undefined,
    summary: row.summary ?? undefined,
    usageDescription: row.usage_description ?? undefined,
    status: row.status as IntegrationStatus,
    metadata: JSON.parse(row.metadata),
    sourceLocations: JSON.parse(row.source_locations) as SourceLocation[],
  };
}

export interface CreateIntegrationInput {
  repoId: number;
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  status?: IntegrationStatus;
  metadata?: Record<string, unknown>;
  sourceLocations?: SourceLocation[];
}

export function createIntegration(
  db: Database.Database,
  input: CreateIntegrationInput
): Integration {
  const stmt = db.prepare(`
    INSERT INTO integrations (repo_id, name, type, version, summary, usage_description, status, metadata, source_locations)
    VALUES (@repoId, @name, @type, @version, @summary, @usageDescription, @status, @metadata, @sourceLocations)
  `);
  const result = stmt.run({
    repoId: input.repoId,
    name: input.name,
    type: input.type,
    version: input.version ?? null,
    summary: input.summary ?? null,
    usageDescription: input.usageDescription ?? null,
    status: input.status ?? 'discovered',
    metadata: JSON.stringify(input.metadata ?? {}),
    sourceLocations: JSON.stringify(input.sourceLocations ?? []),
  });
  return getIntegration(db, result.lastInsertRowid as number)!;
}

export function getIntegration(
  db: Database.Database,
  id: number
): Integration | undefined {
  const stmt = db.prepare('SELECT * FROM integrations WHERE id = ?');
  const row = stmt.get(id) as IntegrationRow | undefined;
  return row ? rowToIntegration(row) : undefined;
}

export function listIntegrationsByRepo(
  db: Database.Database,
  repoId: number
): Integration[] {
  const stmt = db.prepare('SELECT * FROM integrations WHERE repo_id = ? ORDER BY id');
  const rows = stmt.all(repoId) as IntegrationRow[];
  return rows.map(rowToIntegration);
}

export function listIntegrationsByType(
  db: Database.Database,
  type: IntegrationType
): Integration[] {
  const stmt = db.prepare('SELECT * FROM integrations WHERE type = ? ORDER BY id');
  const rows = stmt.all(type) as IntegrationRow[];
  return rows.map(rowToIntegration);
}

export function updateIntegrationStatus(
  db: Database.Database,
  id: number,
  status: IntegrationStatus
): Integration | undefined {
  const stmt = db.prepare('UPDATE integrations SET status = ? WHERE id = ?');
  stmt.run(status, id);
  return getIntegration(db, id);
}
