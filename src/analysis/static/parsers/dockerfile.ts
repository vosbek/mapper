import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseDockerfile(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'Dockerfile');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const results: DiscoveredIntegration[] = [];
  const exposedPorts: number[] = [];

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    // Collect EXPOSE ports
    const exposeMatch = line.match(/^EXPOSE\s+(.+)/i);
    if (exposeMatch) {
      const ports = exposeMatch[1].split(/\s+/).map((p) => parseInt(p.split('/')[0], 10)).filter((p) => !isNaN(p));
      exposedPorts.push(...ports);
      continue;
    }

    // Parse FROM
    const fromMatch = line.match(/^FROM\s+(\S+)(?:\s+AS\s+\S+)?/i);
    if (!fromMatch) continue;

    const image = fromMatch[1];
    if (image.toLowerCase() === 'scratch') continue;

    // Extract name (without tag/digest)
    const imageName = image.split(':')[0].split('@')[0];

    results.push({
      name: imageName,
      type: 'service' as const,
      version: image.includes(':') ? image.split(':')[1].split('@')[0] : undefined,
      confidence: 'high' as const,
      metadata: { image },
      sourceLocations: [{ file: filePath }],
    });
  }

  // Attach exposed ports to all results (or just the first/last FROM image)
  if (exposedPorts.length > 0 && results.length > 0) {
    for (const result of results) {
      result.metadata['exposedPorts'] = exposedPorts;
    }
  }

  return results;
}
