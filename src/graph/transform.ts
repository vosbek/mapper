import Database from 'better-sqlite3';
import type { GraphData, GraphNode, GraphEdge } from '../types.js';
import { listRepos } from '../db/repos.js';
import { listIntegrationsByRepo } from '../db/integrations.js';
import { listConnectionsByRepo } from '../db/connections.js';

export function buildGraphData(db: Database.Database): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const repos = listRepos(db);

  for (const repo of repos) {
    // Add repo node
    nodes.push({
      id: `repo:${repo.id}`,
      label: repo.name,
      type: 'repo',
      status: repo.scanStatus,
      metadata: {
        path: repo.path,
        url: repo.url,
        lastScanned: repo.lastScanned,
        ...repo.metadata,
      },
    });

    // Add integration nodes
    const integrations = listIntegrationsByRepo(db, repo.id);
    for (const integration of integrations) {
      nodes.push({
        id: `integration:${integration.id}`,
        label: integration.name,
        type: integration.type,
        status: integration.status,
        metadata: {
          summary: integration.summary,
          version: integration.version,
          sourceLocations: integration.sourceLocations,
          ...integration.metadata,
        },
      });
    }

    // Add edges from connections
    const connections = listConnectionsByRepo(db, repo.id);
    for (const connection of connections) {
      let target: string | undefined;

      if (connection.targetIntegrationId != null) {
        target = `integration:${connection.targetIntegrationId}`;
      } else if (connection.targetRepoId != null) {
        target = `repo:${connection.targetRepoId}`;
      }

      if (target) {
        edges.push({
          source: `repo:${connection.sourceRepoId}`,
          target,
          relationship: connection.relationship,
          confidence: connection.confidence,
        });
      }
    }
  }

  return { nodes, edges };
}
