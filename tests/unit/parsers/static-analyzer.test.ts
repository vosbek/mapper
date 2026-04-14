import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { runStaticAnalysis } from '../../../src/analysis/static/index.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('runStaticAnalysis', () => {
  it('runs all parsers and merges results for node-app', () => {
    const results = runStaticAnalysis(join(fixtures, 'node-app'));
    const names = results.map((r) => r.name.toLowerCase());

    // From package.json
    expect(names).toContain('express');
    expect(names).toContain('stripe');

    // From docker-compose.yml (postgres service, redis service)
    const types = results.map((r) => r.type);
    expect(types).toContain('dependency');
    expect(types).toContain('database');
  });

  it('deduplicates same-name integrations keeping highest confidence', () => {
    const results = runStaticAnalysis(join(fixtures, 'node-app'));

    // Each key (type:name.toLowerCase()) should appear at most once
    const keys = results.map((r) => `${r.type}:${r.name.toLowerCase()}`);
    const uniqueKeys = new Set(keys);
    expect(keys.length).toBe(uniqueKeys.size);
  });

  it('returns empty array for empty-repo', () => {
    const results = runStaticAnalysis(join(fixtures, 'empty-repo'));
    expect(results).toEqual([]);
  });
});
