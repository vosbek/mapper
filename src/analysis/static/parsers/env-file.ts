import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { DiscoveredIntegration, IntegrationType } from '../../../types.js';

const DB_SCHEMES = ['postgresql://', 'postgres://', 'mysql://', 'mongodb://', 'redis://'];

function sanitizeUrl(url: string): string {
  // Replace credentials in connection strings: scheme://user:pass@host -> scheme://***@host
  return url.replace(/(https?:\/\/|[a-z]+:\/\/)([^@\s]+@)/, '$1***@');
}

function classifyUrl(value: string): { type: IntegrationType; name: string } | null {
  const lowerVal = value.toLowerCase();

  for (const scheme of DB_SCHEMES) {
    if (lowerVal.startsWith(scheme)) {
      // Extract host as name
      const withoutScheme = value.slice(scheme.length);
      const hostPart = withoutScheme.replace(/^[^@]*@/, '').split('/')[0].split(':')[0];
      return { type: 'database', name: hostPart || scheme.replace('://', '') };
    }
  }

  if (lowerVal.startsWith('http://') || lowerVal.startsWith('https://')) {
    try {
      const url = new URL(value);
      const hostname = url.hostname;
      const isInternal = hostname.includes('internal') || hostname.includes('local') || hostname.endsWith('.local');
      return { type: isInternal ? 'service' : 'api', name: hostname };
    } catch {
      return null;
    }
  }

  return null;
}

export function parseEnvFile(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, '.env');
  if (!existsSync(filePath)) return [];

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const results: DiscoveredIntegration[] = [];
  const seen = new Set<string>();

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    const value = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');

    if (!value) continue;

    const classified = classifyUrl(value);
    if (!classified) continue;

    const dedupeKey = `${classified.type}:${classified.name}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      name: classified.name,
      type: classified.type,
      confidence: 'medium' as const,
      metadata: {
        envKey: key,
        sanitizedValue: sanitizeUrl(value),
      },
      sourceLocations: [{ file: filePath }],
    });
  }

  return results;
}
