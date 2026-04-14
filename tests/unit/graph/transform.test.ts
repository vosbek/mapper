import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { createTestDb } from '../../../src/db/index.js';
import { createRepo } from '../../../src/db/repos.js';
import { createIntegration } from '../../../src/db/integrations.js';
import { createConnection } from '../../../src/db/connections.js';
import { buildGraphData } from '../../../src/graph/transform.js';

let db: Database.Database;

beforeEach(() => {
  db = createTestDb();
});

describe('buildGraphData', () => {
  it('builds graph with repo node and integration nodes', () => {
    const repo = createRepo(db, { name: 'my-service', path: '/repos/my-service' });
    createIntegration(db, { repoId: repo.id, name: 'express', type: 'dependency' });
    createIntegration(db, { repoId: repo.id, name: 'postgres', type: 'database' });

    const graph = buildGraphData(db);

    // 1 repo + 2 integrations = 3 nodes
    expect(graph.nodes).toHaveLength(3);

    const repoNode = graph.nodes.find((n) => n.id === `repo:${repo.id}`);
    expect(repoNode).toBeDefined();
    expect(repoNode!.type).toBe('repo');
    expect(repoNode!.label).toBe('my-service');
    expect(repoNode!.status).toBe('pending');

    const integrationNodes = graph.nodes.filter((n) => n.type !== 'repo');
    expect(integrationNodes).toHaveLength(2);
    const integrationLabels = integrationNodes.map((n) => n.label);
    expect(integrationLabels).toContain('express');
    expect(integrationLabels).toContain('postgres');
  });

  it('builds edges from repo-to-integration connections', () => {
    const repo = createRepo(db, { name: 'svc-a', path: '/repos/svc-a' });
    const integration = createIntegration(db, {
      repoId: repo.id,
      name: 'stripe',
      type: 'api',
    });
    createConnection(db, {
      sourceRepoId: repo.id,
      targetIntegrationId: integration.id,
      relationship: 'calls_api',
      confidence: 'high',
    });

    const graph = buildGraphData(db);

    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0].source).toBe(`repo:${repo.id}`);
    expect(graph.edges[0].target).toBe(`integration:${integration.id}`);
    expect(graph.edges[0].relationship).toBe('calls_api');
    expect(graph.edges[0].confidence).toBe('high');
  });

  it('includes repo-to-repo edges', () => {
    const repoA = createRepo(db, { name: 'svc-a', path: '/repos/svc-a' });
    const repoB = createRepo(db, { name: 'svc-b', path: '/repos/svc-b' });
    createConnection(db, {
      sourceRepoId: repoA.id,
      targetRepoId: repoB.id,
      relationship: 'depends_on',
      confidence: 'medium',
    });

    const graph = buildGraphData(db);

    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0].source).toBe(`repo:${repoA.id}`);
    expect(graph.edges[0].target).toBe(`repo:${repoB.id}`);
    expect(graph.edges[0].relationship).toBe('depends_on');
  });

  it('returns empty graph for empty DB', () => {
    const graph = buildGraphData(db);

    expect(graph.nodes).toEqual([]);
    expect(graph.edges).toEqual([]);
  });
});
