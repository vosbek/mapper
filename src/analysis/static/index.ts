import type { DiscoveredIntegration, Confidence } from '../../types.js';
import { parsePackageJson } from './parsers/package-json.js';
import { parsePomXml } from './parsers/pom-xml.js';
import { parseRequirementsTxt } from './parsers/requirements-txt.js';
import { parseGoMod } from './parsers/go-mod.js';
import { parseCargoToml } from './parsers/cargo-toml.js';
import { parseEnvFile } from './parsers/env-file.js';
import { parseDockerfile } from './parsers/dockerfile.js';
import { parseDockerCompose } from './parsers/docker-compose.js';
import { parseCiConfig } from './parsers/ci-config.js';

const PARSERS = [
  parsePackageJson,
  parsePomXml,
  parseRequirementsTxt,
  parseGoMod,
  parseCargoToml,
  parseEnvFile,
  parseDockerfile,
  parseDockerCompose,
  parseCiConfig,
];

const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function runStaticAnalysis(repoPath: string): DiscoveredIntegration[] {
  const all: DiscoveredIntegration[] = [];

  for (const parser of PARSERS) {
    try {
      const results = parser(repoPath);
      all.push(...results);
    } catch {
      // Individual parser failures are silently ignored
    }
  }

  // Deduplicate by type:name.toLowerCase()
  const map = new Map<string, DiscoveredIntegration>();

  for (const item of all) {
    const key = `${item.type}:${item.name.toLowerCase()}`;
    const existing = map.get(key);

    if (!existing) {
      map.set(key, { ...item, sourceLocations: [...item.sourceLocations] });
    } else {
      // Keep highest confidence
      const existingRank = CONFIDENCE_RANK[existing.confidence];
      const itemRank = CONFIDENCE_RANK[item.confidence];

      if (itemRank > existingRank) {
        map.set(key, {
          ...item,
          sourceLocations: [...existing.sourceLocations, ...item.sourceLocations],
        });
      } else {
        // Merge sourceLocations into existing
        existing.sourceLocations.push(...item.sourceLocations);
      }
    }
  }

  return Array.from(map.values());
}
