import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { parsePomXml } from '../../../src/analysis/static/parsers/pom-xml.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const fixtures = join(__dirname, '../../fixtures/repos');

describe('parsePomXml', () => {
  it('returns dependencies from java-app', () => {
    const result = parsePomXml(join(fixtures, 'java-app'));
    const names = result.map((d) => d.name);
    expect(names).toContain('spring-boot-starter-web');
    expect(names).toContain('spring-boot-starter-data-jpa');
    expect(names).toContain('postgresql');
    expect(names).toContain('spring-kafka');
  });

  it('includes groupId in metadata', () => {
    const result = parsePomXml(join(fixtures, 'java-app'));
    const pg = result.find((d) => d.name === 'postgresql');
    expect(pg?.metadata.groupId).toBe('org.postgresql');
  });

  it('includes version', () => {
    const result = parsePomXml(join(fixtures, 'java-app'));
    const pg = result.find((d) => d.name === 'postgresql');
    expect(pg?.version).toBe('42.7.0');
  });

  it('sets type to dependency and confidence to high', () => {
    const result = parsePomXml(join(fixtures, 'java-app'));
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('returns [] for repo without pom.xml', () => {
    expect(parsePomXml(join(fixtures, 'node-app'))).toEqual([]);
  });

  it('returns [] for empty-repo', () => {
    expect(parsePomXml(join(fixtures, 'empty-repo'))).toEqual([]);
  });

  it('includes sourceLocations pointing to pom.xml', () => {
    const result = parsePomXml(join(fixtures, 'java-app'));
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('pom.xml');
    }
  });
});
