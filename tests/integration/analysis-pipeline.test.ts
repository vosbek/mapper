import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { runAnalysisPipeline } from '../../src/analysis/pipeline.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../fixtures/repos');

describe('runAnalysisPipeline', () => {
  it('analyzes node-app fixture end to end', async () => {
    const results = await runAnalysisPipeline(join(fixtures, 'node-app'), {
      skipClaude: true,
    });

    expect(results.length).toBeGreaterThan(5);

    const types = results.map((r) => r.type);
    expect(types).toContain('dependency');
    expect(types).toContain('database');
  });

  it('analyzes python-app fixture', async () => {
    const results = await runAnalysisPipeline(join(fixtures, 'python-app'), {
      skipClaude: true,
    });

    expect(results.length).toBeGreaterThan(3);

    const names = results.map((r) => r.name.toLowerCase());
    expect(names).toContain('flask');
  });

  it('returns empty array for empty-repo', async () => {
    const results = await runAnalysisPipeline(join(fixtures, 'empty-repo'), {
      skipClaude: true,
    });

    expect(results).toEqual([]);
  });
});
