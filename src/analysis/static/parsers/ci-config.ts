import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import YAML from 'yaml';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseCiConfig(repoPath: string): DiscoveredIntegration[] {
  const workflowsDir = join(repoPath, '.github', 'workflows');
  if (!existsSync(workflowsDir)) return [];

  let files: string[];
  try {
    files = readdirSync(workflowsDir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
  } catch {
    return [];
  }

  const results: DiscoveredIntegration[] = [];

  for (const fileName of files) {
    const filePath = join(workflowsDir, fileName);
    let content: string;
    try {
      content = readFileSync(filePath, 'utf-8');
    } catch {
      continue;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = YAML.parse(content) as Record<string, unknown>;
    } catch {
      continue;
    }

    if (!parsed || typeof parsed !== 'object') continue;

    const jobs = parsed['jobs'] as Record<string, unknown> | undefined;
    if (!jobs || typeof jobs !== 'object') continue;

    for (const [, jobDef] of Object.entries(jobs)) {
      if (!jobDef || typeof jobDef !== 'object') continue;
      const job = jobDef as Record<string, unknown>;

      const services = job['services'] as Record<string, unknown> | undefined;
      if (!services || typeof services !== 'object') continue;

      for (const [serviceName, serviceDef] of Object.entries(services)) {
        if (!serviceDef || typeof serviceDef !== 'object') continue;
        const svc = serviceDef as Record<string, unknown>;

        const image = svc['image'];
        if (typeof image !== 'string') continue;

        const imageParts = image.split(':');
        const imageVersion = imageParts[1] || undefined;

        results.push({
          name: serviceName,
          type: 'service' as const,
          version: imageVersion,
          confidence: 'medium' as const,
          metadata: { image },
          sourceLocations: [{ file: filePath }],
        });
      }
    }
  }

  return results;
}
