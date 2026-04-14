import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import YAML from 'yaml';
import type { DiscoveredIntegration, IntegrationType } from '../../../types.js';

const DB_IMAGES = ['postgres', 'postgresql', 'mysql', 'mariadb', 'mongo', 'mongodb', 'redis'];
const QUEUE_IMAGES = ['rabbitmq', 'kafka', 'zookeeper', 'activemq', 'nats'];

function classifyImage(imageName: string): IntegrationType {
  const lower = imageName.toLowerCase();
  for (const db of DB_IMAGES) {
    if (lower === db || lower.startsWith(db + ':') || lower.endsWith('/' + db) || lower.includes('/' + db + ':')) {
      return 'database';
    }
  }
  for (const q of QUEUE_IMAGES) {
    if (lower === q || lower.startsWith(q + ':') || lower.endsWith('/' + q) || lower.includes('/' + q + ':')) {
      return 'queue';
    }
  }
  return 'service';
}

export function parseDockerCompose(repoPath: string): DiscoveredIntegration[] {
  // Try both yml and yaml extensions
  let filePath = join(repoPath, 'docker-compose.yml');
  if (!existsSync(filePath)) {
    filePath = join(repoPath, 'docker-compose.yaml');
    if (!existsSync(filePath)) return [];
  }

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = YAML.parse(content) as Record<string, unknown>;
  } catch {
    return [];
  }

  if (!parsed || typeof parsed !== 'object') return [];

  const services = parsed['services'] as Record<string, unknown> | undefined;
  if (!services || typeof services !== 'object') return [];

  const results: DiscoveredIntegration[] = [];

  for (const [serviceName, serviceDef] of Object.entries(services)) {
    if (!serviceDef || typeof serviceDef !== 'object') continue;
    const svc = serviceDef as Record<string, unknown>;

    // Skip services that build locally (they are the app itself)
    if (svc['build'] !== undefined) continue;

    const image = svc['image'];
    if (typeof image !== 'string') continue;

    // Extract image name and version
    const imageParts = image.split(':');
    const imageName = imageParts[0];
    const imageVersion = imageParts[1] || undefined;
    const type = classifyImage(image);

    results.push({
      name: serviceName,
      type,
      version: imageVersion,
      confidence: 'high' as const,
      metadata: { image },
      sourceLocations: [{ file: filePath }],
    });
  }

  return results;
}
