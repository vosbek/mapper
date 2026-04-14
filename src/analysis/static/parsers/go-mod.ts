import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseGoMod(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'go.mod');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const results: DiscoveredIntegration[] = [];

  // Match require block(s): require ( ... )
  const blockRegex = /require\s*\(([\s\S]*?)\)/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = blockRegex.exec(content)) !== null) {
    const block = blockMatch[1];
    for (const rawLine of block.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//')) continue;
      // module path version [// indirect]
      const parts = line.split(/\s+/);
      if (parts.length < 2) continue;
      const modulePath = parts[0];
      const version = parts[1];
      results.push({
        name: modulePath,
        type: 'dependency' as const,
        version,
        confidence: 'high' as const,
        metadata: {},
        sourceLocations: [{ file: filePath }],
      });
    }
  }

  // Also handle single-line: require module/path v1.2.3
  const singleRegex = /^require\s+(\S+)\s+(\S+)/gm;
  let singleMatch: RegExpExecArray | null;
  while ((singleMatch = singleRegex.exec(content)) !== null) {
    results.push({
      name: singleMatch[1],
      type: 'dependency' as const,
      version: singleMatch[2],
      confidence: 'high' as const,
      metadata: {},
      sourceLocations: [{ file: filePath }],
    });
  }

  return results;
}
