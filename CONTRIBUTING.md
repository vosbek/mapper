# Contributing

Thank you for contributing to `beautiful`. This document covers development setup, how to extend the parser and integration systems, and how to run the test suite.

---

## Development Setup

**Prerequisites**

- Node.js 20+
- npm 10+
- An `ANTHROPIC_API_KEY` for tests that hit Claude (integration / e2e only)

**Install**

```bash
git clone https://github.com/your-org/beautiful.git
cd beautiful
npm install
```

**Run the CLI in development (no build step)**

```bash
npm run beautiful -- scan /path/to/repo
# equivalent to: tsx src/cli/index.ts scan /path/to/repo
```

**Run the web UI dev server with hot reload**

```bash
npm run dev:web
# Vite dev server starts at http://localhost:5173
```

Note: the Vite dev server proxies WebSocket connections to port 3000. Start `beautiful serve` in another terminal first.

**Build**

```bash
npm run build
# Compiles CLI → dist/ and web UI → web/dist/
```

---

## How to Add a New Parser

Static parsers live in `src/analysis/static/parsers/`. Each parser is a pure function that accepts a `repoPath` string and returns `DiscoveredIntegration[]`.

### Step 1 — Create the parser file

```bash
touch src/analysis/static/parsers/my-new-parser.ts
```

Implement the parser function:

```typescript
// src/analysis/static/parsers/my-new-parser.ts
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DiscoveredIntegration } from '../../../types.js';

export function parseMyFormat(repoPath: string): DiscoveredIntegration[] {
  const filePath = join(repoPath, 'my-config-file.ext');
  if (!existsSync(filePath)) return [];

  const content = readFileSync(filePath, 'utf-8');
  const results: DiscoveredIntegration[] = [];

  // ... parse content and push DiscoveredIntegration objects ...

  return results;
}
```

A `DiscoveredIntegration` must have at minimum:

```typescript
{
  name: string;
  type: IntegrationType;         // 'dependency' | 'api' | 'database' | ...
  confidence: Confidence;        // 'high' | 'medium' | 'low'
  metadata: Record<string, unknown>;
  sourceLocations: SourceLocation[];  // [{ file: string, line?: number }]
}
```

### Step 2 — Export the function from the parsers index

Open `src/analysis/static/index.ts` and add your parser to the `PARSERS` array:

```typescript
import { parseMyFormat } from './parsers/my-new-parser.js';

const PARSERS = [
  parsePackageJson,
  parsePomXml,
  // ... existing parsers ...
  parseMyFormat,   // <-- add here
];
```

The orchestrator calls every parser in the array and deduplicates results automatically.

### Step 3 — Add a unit test

Create a test file alongside the parser:

```bash
touch tests/unit/parsers/my-new-parser.test.ts
```

```typescript
import { describe, it, expect } from 'vitest';
import { parseMyFormat } from '../../../src/analysis/static/parsers/my-new-parser.js';
import { makeFixtureRepo } from '../../helpers/fixtures.js';

describe('parseMyFormat', () => {
  it('returns empty array when config file is absent', () => {
    const dir = makeFixtureRepo({});
    expect(parseMyFormat(dir)).toEqual([]);
  });

  it('discovers a database integration', () => {
    const dir = makeFixtureRepo({
      'my-config-file.ext': '...',
    });
    const results = parseMyFormat(dir);
    expect(results).toHaveLength(1);
    expect(results[0].type).toBe('database');
    expect(results[0].confidence).toBe('high');
  });
});
```

Run unit tests to verify:

```bash
npm test -- tests/unit/parsers/my-new-parser.test.ts
```

---

## How to Add a New Integration Type

Integration types are defined in `src/types.ts`.

### Step 1 — Add the type to `IntegrationType`

```typescript
// src/types.ts
export type IntegrationType =
  | 'dependency'
  | 'api'
  | 'database'
  | 'service'
  | 'queue'
  | 'storage'
  | 'auth'
  | 'my-new-type';   // <-- add here
```

TypeScript will immediately surface every place in the codebase that needs updating via exhaustive type checks.

### Step 2 — Update type guards and mappings

**Connection relationship mapping** — in `src/cli/commands/scan.ts`, add an entry to `TYPE_TO_RELATIONSHIP` if your type has a natural default relationship:

```typescript
const TYPE_TO_RELATIONSHIP: Partial<Record<IntegrationType, ConnectionRelationship>> = {
  database: 'reads_from',
  api: 'calls_api',
  auth: 'authenticates_with',
  queue: 'publishes_to',
  storage: 'writes_to',
  'my-new-type': 'depends_on',   // <-- add here
};
```

**Graph node colour** — in the web UI (`web/src/components/EcosystemGraph.tsx`), add a colour mapping for the new type so it renders distinctly in the force graph.

### Step 3 — Update tests

If you have integration tests that assert on specific node types, add coverage for the new type.

---

## Running Tests

### Unit tests

```bash
npm test
# or in watch mode:
npm run test:watch
```

Unit tests live in `tests/unit/`. They use Vitest and do not require a running server or database.

### Integration tests

```bash
npm test -- tests/integration/
```

Integration tests exercise the full analysis pipeline and database layer against fixture repositories. They do not require Claude (fixtures use `--skip-claude` equivalents).

### End-to-end tests

```bash
npm run test:e2e
```

E2E tests use Playwright and spin up a real server. They require the project to be built first (`npm run build`) and the web UI to be compiled.

To run a specific test file:

```bash
npx playwright test tests/e2e/scan-flow.spec.ts
```

---

## Code Style and Conventions

- **TypeScript strict mode** — `tsconfig.json` enables `strict: true`. No `any` without a comment explaining why.
- **ESM** — the project uses `"type": "module"`. All imports use `.js` extensions (TypeScript resolves them to `.ts` at compile time).
- **No default exports from library modules** — named exports only. Default exports are allowed only in the CLI entry point.
- **Pure functions for parsers** — parsers must not read from or write to global state or perform network calls. Side effects belong in the CLI layer.
- **Error handling** — the static analysis orchestrator silently swallows individual parser exceptions (a missing file is not an error). Throw meaningful errors in the CLI layer where a user message is appropriate.
- **Test file naming** — `*.test.ts` for unit tests, `*.spec.ts` for e2e tests.
- **Commit messages** — follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
