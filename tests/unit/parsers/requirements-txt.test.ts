import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseRequirementsTxt } from '../../../src/analysis/static/parsers/requirements-txt.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parseRequirementsTxt', () => {
  it('returns dependencies from python-app', () => {
    const result = parseRequirementsTxt(join(fixtures, 'python-app'));
    const names = result.map((d) => d.name);
    expect(names).toContain('flask');
    expect(names).toContain('sqlalchemy');
    expect(names).toContain('celery');
    expect(names).toContain('redis');
    expect(names).toContain('boto3');
    expect(names).toContain('requests');
  });

  it('lowercases package names', () => {
    const result = parseRequirementsTxt(join(fixtures, 'python-app'));
    for (const dep of result) {
      expect(dep.name).toBe(dep.name.toLowerCase());
    }
  });

  it('extracts version from == syntax', () => {
    const result = parseRequirementsTxt(join(fixtures, 'python-app'));
    const flask = result.find((d) => d.name === 'flask');
    expect(flask?.version).toBe('3.0.0');
  });

  it('sets type to dependency and confidence to high', () => {
    const result = parseRequirementsTxt(join(fixtures, 'python-app'));
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('returns [] for repo without requirements.txt', () => {
    expect(parseRequirementsTxt(join(fixtures, 'node-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parseRequirementsTxt(join(fixtures, 'empty-repo'))).toEqual([]);
  });

  it('includes sourceLocations pointing to requirements.txt', () => {
    const result = parseRequirementsTxt(join(fixtures, 'python-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('requirements.txt');
    }
  });
});
