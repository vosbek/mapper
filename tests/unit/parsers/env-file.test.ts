import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseEnvFile } from '../../../src/analysis/static/parsers/env-file.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parseEnvFile', () => {
  describe('node-app .env', () => {
    it('detects database URLs as type database', () => {
      const result = parseEnvFile(join(fixtures, 'node-app'));
      const dbs = result.filter((d) => d.type === 'database');
      expect(dbs.length).toBeGreaterThan(0);
    });

    it('detects redis URL as type database', () => {
      const result = parseEnvFile(join(fixtures, 'node-app'));
      const redis = result.find((d) => d.name.includes('cache') || d.name.includes('redis'));
      expect(redis).toBeDefined();
      expect(redis?.type).toBe('database');
    });

    it('detects internal HTTPS URL as type service', () => {
      const result = parseEnvFile(join(fixtures, 'node-app'));
      const svc = result.find((d) => d.type === 'service');
      expect(svc).toBeDefined();
    });

    it('confidence is medium', () => {
      const result = parseEnvFile(join(fixtures, 'node-app'));
      for (const item of result) {
        expect(item.confidence).toBe('medium');
      }
    });

    it('sanitizes credentials in metadata', () => {
      const result = parseEnvFile(join(fixtures, 'node-app'));
      for (const item of result) {
        const sanitized = item.metadata['sanitizedValue'] as string | undefined;
        if (sanitized) {
          expect(sanitized).not.toMatch(/user:pass/);
        }
      }
    });
  });

  describe('python-app .env', () => {
    it('detects postgresql database URL', () => {
      const result = parseEnvFile(join(fixtures, 'python-app'));
      const db = result.find((d) => d.type === 'database' && d.name.includes('db'));
      expect(db).toBeDefined();
    });

    it('detects external API (stripe) as type api', () => {
      const result = parseEnvFile(join(fixtures, 'python-app'));
      const api = result.find((d) => d.type === 'api');
      expect(api).toBeDefined();
      expect(api?.name).toContain('stripe');
    });
  });

  describe('config-only .env', () => {
    it('detects mysql database', () => {
      const result = parseEnvFile(join(fixtures, 'config-only'));
      const db = result.find((d) => d.type === 'database');
      expect(db).toBeDefined();
    });

    it('detects external API URL', () => {
      const result = parseEnvFile(join(fixtures, 'config-only'));
      const api = result.find((d) => d.type === 'api');
      expect(api).toBeDefined();
    });
  });

  it('returns [] for repo without .env', () => {
    expect(parseEnvFile(join(fixtures, 'java-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parseEnvFile(join(fixtures, 'empty-repo'))).toEqual([]);
  });
});
