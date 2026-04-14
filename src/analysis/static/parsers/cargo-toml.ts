import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import TOML from 'toml';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseCargoToml(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'Cargo.toml');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = TOML.parse(content) as Record<string, unknown>;
  } catch {
    return [];
  }

  const deps = parsed['dependencies'] as Record<string, unknown> | undefined;
  if (!deps || typeof deps !== 'object') return [];

  const results: DiscoveredIntegration[] = [];

  for (const [name, value] of Object.entries(deps)) {
    let version: string | undefined;
    if (typeof value === 'string') {
      version = value;
    } else if (typeof value === 'object' && value !== null) {
      const tbl = value as Record<string, unknown>;
      version = typeof tbl['version'] === 'string' ? tbl['version'] : undefined;
    }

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
