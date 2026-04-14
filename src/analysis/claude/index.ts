import { execFile } from 'child_process';
import { promisify } from 'util';
import type { DiscoveredIntegration } from '../../types.js';

const execFileAsync = promisify(execFile);

function buildPrompt(repoPath: string, staticResults: DiscoveredIntegration[]): string {
  const staticSummary = staticResults.length > 0
    ? `Static analysis already found these integrations:\n${JSON.stringify(staticResults, null, 2)}\n\n`
    : '';

  return (
    `You are analyzing a software repository to identify integrations, dependencies, and services.\n\n` +
    `Repository path: ${repoPath}\n\n` +
    staticSummary +
    `Please analyze the repository and return a JSON array of discovered integrations. ` +
    `Each integration should have: name, type (one of: dependency, api, database, service, queue, storage, auth), ` +
    `confidence (high/medium/low), metadata (object), sourceLocations (array of {file, line?}), ` +
    `and optionally: version, summary, usageDescription.\n\n` +
    `Enrich existing integrations with summary and usageDescription where possible, and add any new ones you find.\n\n` +
    `Respond with ONLY a valid JSON array, no other text.`
  );
}

function extractJsonArray(text: string): DiscoveredIntegration[] {
  // Try to find a JSON array in the response
  const arrayMatch = text.match(/\[[\s\S]*\]/);
  if (!arrayMatch) return [];

  try {
    const parsed = JSON.parse(arrayMatch[0]) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as DiscoveredIntegration[];
  } catch {
    return [];
  }
}

export async function runClaudeAnalysis(
  repoPath: string,
  staticResults: DiscoveredIntegration[]
): Promise<DiscoveredIntegration[]> {
  const prompt = buildPrompt(repoPath, staticResults);

  try {
    const { stdout } = await execFileAsync(
      'claude',
      ['--print', '--output-format', 'text', prompt],
      { cwd: repoPath, timeout: 120_000 }
    );

    return extractJsonArray(stdout);
  } catch {
    return [];
  }
}
