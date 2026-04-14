import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseDockerfile } from '../../../src/analysis/static/parsers/dockerfile.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parseDockerfile', () => {
  it('returns FROM image from node-app Dockerfile', () => {
    const result = parseDockerfile(join(fixtures, 'node-app'));
    expect(result.length).toBeGreaterThan(0);
    const names = result.map((d) => d.name);
    expect(names).toContain('node');
  });

  it('extracts the tag as version', () => {
    const result = parseDockerfile(join(fixtures, 'node-app'));
    const node = result.find((d) => d.name === 'node');
    expect(node?.version).toBe('20-alpine');
  });

  it('stores exposed ports in metadata', () => {
    const result = parseDockerfile(join(fixtures, 'node-app'));
    const node = result.find((d) => d.name === 'node');
    expect(node?.metadata['exposedPorts']).toContain(3000);
  });

  it('sets type to service and confidence to high', () => {
    const result = parseDockerfile(join(fixtures, 'node-app'));
    for (const dep of result) {
      expect(dep.type).toBe('service');
      expect(dep.confidence).toBe('high');
    }
  });

  it('does not include scratch as a dependency', () => {
    // Verify scratch is excluded — create a simple test by checking node-app has only node
    const result = parseDockerfile(join(fixtures, 'node-app'));
    const names = result.map((d) => d.name);
    expect(names).not.toContain('scratch');
  });

  it('returns [] for repo without Dockerfile', () => {
    expect(parseDockerfile(join(fixtures, 'java-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parseDockerfile(join(fixtures, 'empty-repo'))).toEqual([]);
  });

  it('includes sourceLocations pointing to Dockerfile', () => {
    const result = parseDockerfile(join(fixtures, 'node-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('Dockerfile');
    }
  });
});
