import Database from 'better-sqlite3';
import { listRepos } from '../../db/repos.js';
import { listIntegrationsByRepo } from '../../db/integrations.js';
import type { Integration } from '../../types.js';

export interface ExploreOptions {
  skipClaude?: boolean;
}

export function runExplore(
  nameOrId: string,
  db: Database.Database,
  _options: ExploreOptions = {}
): void {
  const repos = listRepos(db);

  const matches: Array<{ integration: Integration; repoPath: string; repoName: string }> = [];

  for (const repo of repos) {
    const integrations = listIntegrationsByRepo(db, repo.id);
    for (const integration of integrations) {
      const matchById = String(integration.id) === nameOrId;
      const matchByName = integration.name.toLowerCase() === nameOrId.toLowerCase();
      if (matchById || matchByName) {
        matches.push({ integration, repoPath: repo.path, repoName: repo.name });
      }
    }
  }

  if (matches.length === 0) {
    console.log(`No integration found for: ${nameOrId}`);
    return;
  }

  if (matches.length > 1) {
    console.error(
      `Ambiguous: found ${matches.length} integrations matching "${nameOrId}". ` +
        'Please use the integration ID instead.'
    );
    console.error('Matches:');
    for (const m of matches) {
      console.error(`  ID ${m.integration.id}: ${m.integration.name} in ${m.repoName} (${m.repoPath})`);
    }
    return;
  }

  const { integration, repoPath, repoName } = matches[0];
  console.log(`Found integration: ${integration.name} (ID: ${integration.id})`);
  console.log(`  Type:    ${integration.type}`);
  console.log(`  Repo:    ${repoName}`);
  console.log(`  Status:  ${integration.status}`);
  if (integration.summary) {
    console.log(`  Summary: ${integration.summary}`);
  }
  console.log('');
  console.log(`To re-scan the repo containing this integration, run:`);
  console.log(`  beautiful scan "${repoPath}"`);
}
