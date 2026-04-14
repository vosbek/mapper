import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { DiscoveredIntegration } from '../../../types.js';

export function parsePackageJson(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'package.json');
  if (!existsSync(filePath)) return [];

  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(readFileSync(filePath, 'utf-8')) as Record<string, unknown>;
  } catch {
    return [];
  }

  const deps = pkg['dependencies'] as Record<string, string> | undefined;
  if (!deps || typeof deps !== 'object') return [];

  return Object.entries(deps).map(([name, version]) => ({
    name,
    type: 'dependency' as const,
    version: typeof version === 'string' ? version : undefined,
    confidence: 'high' as const,
    metadata: {},
    sourceLocations: [{ file: filePath }],
  }));
}
