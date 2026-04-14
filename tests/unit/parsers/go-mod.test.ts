import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parseGoMod } from '../../../src/analysis/static/parsers/go-mod.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parseGoMod', () => {
  it('returns dependencies from go-app', () => {
    const result = parseGoMod(join(fixtures, 'go-app'));
    const names = result.map((d) => d.name);
    expect(names).toContain('github.com/gin-gonic/gin');
    expect(names).toContain('github.com/jackc/pgx/v5');
    expect(names).toContain('github.com/redis/go-redis/v9');
    expect(names).toContain('github.com/aws/aws-sdk-go-v2');
    expect(names).toContain('google.golang.org/grpc');
  });

  it('extracts versions from require block', () => {
    const result = parseGoMod(join(fixtures, 'go-app'));
    const gin = result.find((d) => d.name === 'github.com/gin-gonic/gin');
    expect(gin?.version).toBe('v1.9.1');
  });

  it('sets type to dependency and confidence to high', () => {
    const result = parseGoMod(join(fixtures, 'go-app'));
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('returns [] for repo without go.mod', () => {
    expect(parseGoMod(join(fixtures, 'node-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parseGoMod(join(fixtures, 'empty-repo'))).toEqual([]);
  });

  it('includes sourceLocations pointing to go.mod', () => {
    const result = parseGoMod(join(fixtures, 'go-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('go.mod');
    }
  });
});
