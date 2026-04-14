import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import type { AppServer } from '../server.js';
import type { ConnectionRelationship, IntegrationType } from '../../types.js';
import { runAnalysisPipeline } from '../../analysis/pipeline.js';
import { createRepo, getRepoByPath, updateScanStatus } from '../../db/repos.js';
import { createIntegration } from '../../db/integrations.js';
import { createConnection } from '../../db/connections.js';
import { buildGraphData } from '../../graph/transform.js';

export interface ScanOptions {
  skipClaude?: boolean;
  onProgress?: (message: string) => void;
}

const TYPE_TO_RELATIONSHIP: Partial<Record<IntegrationType, ConnectionRelationship>> = {
  database: 'reads_from',
  api: 'calls_api',
  auth: 'authenticates_with',
  queue: 'publishes_to',
  storage: 'writes_to',
};

export async function runScan(
  repoPath: string,
  db: Database.Database,
  server: AppServer | null,
  options: ScanOptions = {}
): Promise<void> {
  const { skipClaude = false, onProgress } = options;

  // Resolve absolute path
  const absolutePath = resolve(repoPath);

  // Derive repo name from path
  const repoName = absolutePath.split(/[\\/]/).filter(Boolean).pop() ?? absolutePath;

  // Broadcast scan started
  server?.broadcast({ type: 'scan:started', repoName });
  onProgress?.(`Scanning repo: ${repoName}`);

  // Create or get existing repo
  let repo = getRepoByPath(db, absolutePath);
  if (!repo) {
    repo = createRepo(db, { name: repoName, path: absolutePath });
  }

  // Update status to scanning
  updateScanStatus(db, repo.id, 'scanning');

  try {
    // Run analysis pipeline
    const discovered = await runAnalysisPipeline(absolutePath, {
      skipClaude,
      onProgress: (msg) => {
        onProgress?.(msg);
        server?.broadcast({ type: 'scan:progress', message: msg });
      },
    });

    // Store integrations and connections
    for (const di of discovered) {
      const integration = createIntegration(db, {
        repoId: repo.id,
        name: di.name,
        type: di.type,
        version: di.version,
        summary: di.summary,
        usageDescription: di.usageDescription,
        status: 'discovered',
        metadata: di.metadata,
        sourceLocations: di.sourceLocations,
      });

      const relationship: ConnectionRelationship =
        TYPE_TO_RELATIONSHIP[di.type] ?? 'depends_on';

      createConnection(db, {
        sourceRepoId: repo.id,
        targetIntegrationId: integration.id,
        relationship,
        confidence: di.confidence,
        evidence: {
          sourceLocations: di.sourceLocations,
        },
      });
    }

    // Update status to completed
    updateScanStatus(db, repo.id, 'completed', new Date().toISOString());

    // Broadcast graph update
    const graphData = buildGraphData(db);
    server?.broadcast({ type: 'graph:update', data: graphData });
    server?.broadcast({ type: 'scan:completed', repoName });

    onProgress?.(`Scan completed: ${discovered.length} integrations found`);
  } catch (err) {
    updateScanStatus(db, repo.id, 'failed');
    const errorMsg = err instanceof Error ? err.message : String(err);
    server?.broadcast({ type: 'scan:error', error: errorMsg });
    throw err;
  }
}
