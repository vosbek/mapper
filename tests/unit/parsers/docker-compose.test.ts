import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseDockerCompose } from '../../../src/analysis/static/parsers/docker-compose.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parseDockerCompose', () => {
  describe('node-app docker-compose.yml', () => {
    it('returns services with image: (skips services with build:)', () => {
      const result = parseDockerCompose(join(fixtures, 'node-app'));
      const names = result.map((d) => d.name);
      // app service has build:, should be excluded
      expect(names).not.toContain('app');
      expect(names).toContain('postgres');
      expect(names).toContain('redis');
    });

    it('classifies postgres as database', () => {
      const result = parseDockerCompose(join(fixtures, 'node-app'));
      const pg = result.find((d) => d.name === 'postgres');
      expect(pg?.type).toBe('database');
    });

    it('classifies redis as database', () => {
      const result = parseDockerCompose(join(fixtures, 'node-app'));
      const redis = result.find((d) => d.name === 'redis');
      expect(redis?.type).toBe('database');
    });

    it('extracts version from image tag', () => {
      const result = parseDockerCompose(join(fixtures, 'node-app'));
      const pg = result.find((d) => d.name === 'postgres');
      expect(pg?.version).toBe('16');
    });

    it('sets confidence to high', () => {
      const result = parseDockerCompose(join(fixtures, 'node-app'));
      for (const dep of result) {
        expect(dep.confidence).toBe('high');
      }
    });
  });

  describe('python-app docker-compose.yml', () => {
    it('skips services with build:', () => {
      const result = parseDockerCompose(join(fixtures, 'python-app'));
      const names = result.map((d) => d.name);
      expect(names).not.toContain('web');
      expect(names).not.toContain('worker');
    });

    it('returns db (postgres) and redis services', () => {
      const result = parseDockerCompose(join(fixtures, 'python-app'));
      const names = result.map((d) => d.name);
      expect(names).toContain('db');
      expect(names).toContain('redis');
    });

    it('classifies db (postgres image) as database', () => {
      const result = parseDockerCompose(join(fixtures, 'python-app'));
      const db = result.find((d) => d.name === 'db');
      expect(db?.type).toBe('database');
    });
  });

  describe('config-only docker-compose.yml', () => {
    it('classifies mysql as database', () => {
      const result = parseDockerCompose(join(fixtures, 'config-only'));
      const mysql = result.find((d) => d.type === 'database');
      expect(mysql).toBeDefined();
    });

    it('skips app service with image: (myapp:latest) and classifies it as service', () => {
      const result = parseDockerCompose(join(fixtures, 'config-only'));
      const app = result.find((d) => d.name === 'app');
      // app has image: not build:, so it should be included as a service
      expect(app?.type).toBe('service');
    });
  });

  it('returns [] for repo without docker-compose', () => {
    expect(parseDockerCompose(join(fixtures, 'go-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parseDockerCompose(join(fixtures, 'empty-repo'))).toEqual([]);
  });

  it('includes sourceLocations pointing to docker-compose.yml', () => {
    const result = parseDockerCompose(join(fixtures, 'node-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('docker-compose');
    }
  });
});
