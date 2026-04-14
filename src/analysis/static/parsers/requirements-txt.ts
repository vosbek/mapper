import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseRequirementsTxt(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'requirements.txt');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const results: DiscoveredIntegration[] = [];

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('-')) continue;

    // Handle package==version, package>=version, package~=version, etc.
    const match = line.match(/^([A-Za-z0-9_.-]+)\s*(?:[=<>~!]=?\s*(.+))?$/);
    if (!match) continue;

    const name = match[1].toLowerCase();
    const version = match[2]?.trim() || undefined;

    results.push({
      name,
      type: 'dependency' as const,
      version,
      confidence: 'high' as const,
      metadata: {},
      sourceLocations: [{ file: filePath }],
    });
  }

  return results;
}
