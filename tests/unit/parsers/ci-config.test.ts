import { describe, it, expect, afterEach } from 'vitest';
import { join } from 'path';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { parseCiConfig } from '../../../src/analysis/static/parsers/ci-config.js';

const CI_YML_CONTENT = `
name: CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: postgres
      redis:
        image: redis:7-alpine
    steps:
      - uses: actions/checkout@v4
      - run: npm test
`;

let tmpDir: string | null = null;

afterEach(() => {
  if (tmpDir) {
    rmSync(tmpDir, { recursive: true, force: true });
    tmpDir = null;
  }
});

describe('parseCiConfig', () => {
  it('returns services from .github/workflows/*.yml', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    const names = result.map((d) => d.name);
    expect(names).toContain('postgres');
    expect(names).toContain('redis');
  });

  it('sets type to service', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    for (const dep of result) {
      expect(dep.type).toBe('service');
    }
  });

  it('sets confidence to medium', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    for (const dep of result) {
      expect(dep.confidence).toBe('medium');
    }
  });

  it('extracts version from image tag', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    const pg = result.find((d) => d.name === 'postgres');
    expect(pg?.version).toBe('15');
  });

  it('stores image in metadata', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    const pg = result.find((d) => d.name === 'postgres');
    expect(pg?.metadata['image']).toBe('postgres:15');
  });

  it('returns [] when .github/workflows does not exist', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    expect(parseCiConfig(tmpDir)).toEqual([]);
  });

  it('returns [] for empty-repo fixture', () => {
    const __dirname = join(tmpdir(), '..'); // just need a non-special path
    // Use a real empty path
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    expect(parseCiConfig(tmpDir)).toEqual([]);
  });

  it('includes sourceLocations pointing to workflow file', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'ci-test-'));
    const workflowsDir = join(tmpDir, '.github', 'workflows');
    mkdirSync(workflowsDir, { recursive: true });
    writeFileSync(join(workflowsDir, 'ci.yml'), CI_YML_CONTENT);

    const result = parseCiConfig(tmpDir);
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('ci.yml');
    }
  });
});
