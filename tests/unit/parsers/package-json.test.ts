import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parsePackageJson } from '../../../src/analysis/static/parsers/package-json.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parsePackageJson', () => {
  it('returns dependencies from node-app with high confidence', () => {
    const result = parsePackageJson(join(fixtures, 'node-app'));
    const names = result.map((d) => d.name);
    expect(names).toContain('express');
    expect(names).toContain('stripe');
    expect(names).toContain('pg');
    expect(names).toContain('ioredis');
    expect(names).toContain('@aws-sdk/client-s3');
  });

  it('excludes devDependencies', () => {
    const result = parsePackageJson(join(fixtures, 'node-app'));
    const names = result.map((d) => d.name);
    expect(names).not.toContain('jest');
    expect(names).not.toContain('typescript');
  });

  it('sets correct type and confidence', () => {
    const result = parsePackageJson(join(fixtures, 'node-app'));
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('includes version from package.json', () => {
    const result = parsePackageJson(join(fixtures, 'node-app'));
    const express = result.find((d) => d.name === 'express');
    expect(express?.version).toBe('^4.18.0');
  });

  it('returns [] for repo without package.json', () => {
    const result = parsePackageJson(join(fixtures, 'python-app'));
    expect(result).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    const result = parsePackageJson(join(fixtures, 'empty-repo'));
    expect(result).toEqual([]);
  });

  it('includes sourceLocations pointing to package.json', () => {
    const result = parsePackageJson(join(fixtures, 'node-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations).toHaveLength(1);
      expect(dep.sourceLocations[0].file).toContain('package.json');
    }
  });
});
