import { describe, it, expect, afterEach } from 'vitest';
import { join } from 'path';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { parseCargoToml } from '../../../src/analysis/static/parsers/cargo-toml.js';

const CARGO_TOML_CONTENT = `
[package]
name = "my-rust-app"
version = "0.1.0"
edition = "2021"

[dependencies]
serde = "1.0"
tokio = { version = "1.35", features = ["full"] }
reqwest = { version = "0.11", default-features = false }
anyhow = "1.0"
`;

let tmpDir: string | null = null;

afterEach(() => {
  if (tmpDir) {
    rmSync(tmpDir, { recursive: true, force: true });
    tmpDir = null;
  }
});

describe('parseCargoToml', () => {
  it('returns dependencies from a Cargo.toml with string versions', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    writeFileSync(join(tmpDir, 'Cargo.toml'), CARGO_TOML_CONTENT);

    const result = parseCargoToml(tmpDir);
    const names = result.map((d) => d.name);
    expect(names).toContain('serde');
    expect(names).toContain('tokio');
    expect(names).toContain('reqwest');
    expect(names).toContain('anyhow');
  });

  it('extracts version from string value', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    writeFileSync(join(tmpDir, 'Cargo.toml'), CARGO_TOML_CONTENT);

    const result = parseCargoToml(tmpDir);
    const serde = result.find((d) => d.name === 'serde');
    expect(serde?.version).toBe('1.0');
  });

  it('extracts version from table value with version key', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    writeFileSync(join(tmpDir, 'Cargo.toml'), CARGO_TOML_CONTENT);

    const result = parseCargoToml(tmpDir);
    const tokio = result.find((d) => d.name === 'tokio');
    expect(tokio?.version).toBe('1.35');
  });

  it('sets type to dependency and confidence to high', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    writeFileSync(join(tmpDir, 'Cargo.toml'), CARGO_TOML_CONTENT);

    const result = parseCargoToml(tmpDir);
    for (const dep of result) {
      expect(dep.type).toBe('dependency');
      expect(dep.confidence).toBe('high');
    }
  });

  it('returns [] when Cargo.toml does not exist', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    expect(parseCargoToml(tmpDir)).toEqual([]);
  });

  it('includes sourceLocations pointing to Cargo.toml', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'cargo-test-'));
    writeFileSync(join(tmpDir, 'Cargo.toml'), CARGO_TOML_CONTENT);

    const result = parseCargoToml(tmpDir);
    expect(result.length).toBeGreaterThan(0);
    for (const dep of result) {
      expect(dep.sourceLocations[0].file).toContain('Cargo.toml');
    }
  });
});
