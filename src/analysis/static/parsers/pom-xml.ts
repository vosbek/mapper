import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { XMLParser } from 'fast-xml-parser';
import type { DiscoveredIntegration } from '../../../types.js';

export function parsePomXml(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'pom.xml');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const parser = new XMLParser({ ignoreAttributes: false });
  let parsed: Record<string, unknown>;
  try {
    parsed = parser.parse(content) as Record<string, unknown>;
  } catch {
    return [];
  }

  const project = parsed['project'] as Record<string, unknown> | undefined;
  if (!project) return [];

  const depsContainer = project['dependencies'] as Record<string, unknown> | undefined;
  if (!depsContainer) return [];

  const rawDeps = depsContainer['dependency'];
  if (!rawDeps) return [];

  const depsArray = Array.isArray(rawDeps) ? rawDeps : [rawDeps];

  return depsArray
    .filter((d): d is Record<string, unknown> => typeof d === 'object' && d !== null)
    .map((dep) => {
      const artifactId = String(dep['artifactId'] ?? '');
      const groupId = String(dep['groupId'] ?? '');
      const version = dep['version'] != null ? String(dep['version']) : undefined;

      return {
        name: artifactId,
        type: 'dependency' as const,
        version,
        confidence: 'high' as const,
        metadata: { groupId },
        sourceLocations: [{ file: filePath }],
      };
    })
    .filter((d) => d.name !== '');
}
