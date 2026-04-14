import type { DiscoveredIntegration, Confidence } from '../types.js';
import { runStaticAnalysis } from './static/index.js';
import { runClaudeAnalysis } from './claude/index.js';

export interface PipelineOptions {
  skipClaude?: boolean;
  onProgress?: (message: string) => void;
}

const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function mergeIntegrations(
  base: DiscoveredIntegration[],
  enrichments: DiscoveredIntegration[]
): DiscoveredIntegration[] {
  // Build a map keyed by type:name.toLowerCase() from base (static results)
  const map = new Map<string, DiscoveredIntegration>();
  for (const item of base) {
    const key = `${item.type}:${item.name.toLowerCase()}`;
    map.set(key, { ...item, sourceLocations: [...item.sourceLocations] });
  }

  // Merge Claude results: enrich existing or add new
  for (const item of enrichments) {
    const key = `${item.type}:${item.name.toLowerCase()}`;
    const existing = map.get(key);

    if (!existing) {
      // New integration found by Claude
      map.set(key, { ...item, sourceLocations: [...item.sourceLocations] });
    } else {
      // Enrich existing with summary/usageDescription from Claude
      if (item.summary && !existing.summary) {
        existing.summary = item.summary;
      }
      if (item.usageDescription && !existing.usageDescription) {
        existing.usageDescription = item.usageDescription;
      }
      // Merge source locations
      const existingFiles = new Set(existing.sourceLocations.map((s) => s.file));
      for (const loc of item.sourceLocations) {
        if (!existingFiles.has(loc.file)) {
          existing.sourceLocations.push(loc);
          existingFiles.add(loc.file);
        }
      }
      // Upgrade confidence if Claude found higher
      if (CONFIDENCE_RANK[item.confidence] > CONFIDENCE_RANK[existing.confidence]) {
        existing.confidence = item.confidence;
      }
    }
  }

  return Array.from(map.values());
}

export async function runAnalysisPipeline(
  repoPath: string,
  options?: PipelineOptions
): Promise<DiscoveredIntegration[]> {
  const { skipClaude = false, onProgress } = options ?? {};

  onProgress?.('Running static analysis...');
  const staticResults = runStaticAnalysis(repoPath);
  onProgress?.(`Static analysis found ${staticResults.length} integrations`);

  if (skipClaude) {
    return staticResults;
  }

  onProgress?.('Running Claude analysis...');
  const claudeResults = await runClaudeAnalysis(repoPath, staticResults);
  onProgress?.(`Claude analysis found ${claudeResults.length} integrations`);

  const merged = mergeIntegrations(staticResults, claudeResults);
  onProgress?.(`Merged into ${merged.length} total integrations`);

  return merged;
}
