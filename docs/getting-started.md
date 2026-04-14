# Getting Started

This guide walks you through installing `beautiful`, scanning your first repository, and navigating the web UI.

---

## 1. Install

Clone the repository and install dependencies for both the CLI and the web UI.

```bash
git clone https://github.com/your-org/beautiful.git
cd beautiful
npm install
```

Build the TypeScript CLI and the React web UI.

```bash
npm run build
```

This runs `tsc -p tsconfig.build.json` for the CLI and `vite build` for the web UI (via the `web` workspace). The compiled output lands in `dist/` (CLI) and `web/dist/` (web UI).

**Optional: link the CLI globally**

```bash
npm link
```

After linking, the `beautiful` command is available anywhere on your system. Without linking, use `npx tsx src/cli/index.ts` (for development) or `node dist/cli/index.js`.

**Claude API key** — Claude analysis is enabled by default. Set your key in the environment before running scans:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

If you do not have a key, pass `--skip-claude` to every `scan` command and only static analysis will run.

---

## 2. Scan Your First Repo

Point `beautiful scan` at any local repository.

```bash
beautiful scan /path/to/my-service
```

What happens:

1. The web server starts on port 3000 and your browser opens automatically.
2. The CLI runs 9 static file parsers against the repo (package.json, Dockerfile, .env files, etc.).
3. Results are fed to Claude Code, which enriches them with prose summaries and may discover additional integrations.
4. Everything is written to `beautiful.db` in your current working directory.
5. The browser receives a `graph:update` WebSocket message and renders the graph.

You will see progress messages in the terminal:

```
Server running at http://localhost:3000
Scanning repo: my-service
Running static analysis...
Static analysis found 8 integrations
Running Claude analysis...
Claude analysis found 10 integrations
Merged into 11 total integrations
Scan completed: 11 integrations found
```

To skip Claude (faster, no API key needed):

```bash
beautiful scan /path/to/my-service --skip-claude
```

---

## 3. Explore the Graph

Once the scan completes the browser shows an interactive force-directed graph.

**Nodes**

- **Blue circles** — repositories you have scanned
- **Coloured circles** — integrations, colour-coded by type:
  - Red: `database`
  - Green: `api`
  - Orange: `service`
  - Purple: `queue`
  - Teal: `storage`
  - Yellow: `auth`
  - Grey: `dependency`

**Edges** — directed arrows labelled with the relationship (`reads_from`, `calls_api`, etc.).

**Interaction**

- Drag nodes to rearrange the layout
- Scroll to zoom in and out
- Click any node to open the detail panel on the right

---

## 4. Drill Into a Database Node

Click a repo node to open the **RepoDetailPanel**. You will see:

- Repo name, path, language, and framework
- Scan status badge
- A list of every discovered integration as cards

Find an integration of type `database` and click its card. The **DatabaseERD** view opens, rendering a React Flow diagram of the table schemas that Claude extracted from the repo. Each table is a node; foreign-key relationships are edges.

Use the back button (or click the repo node again) to return to the detail panel.

---

## 5. Export the Graph

Take a snapshot of everything discovered so far.

```bash
beautiful export -o my-graph.json
```

The output file contains the full `GraphData` shape:

```json
{
  "nodes": [...],
  "edges": [...]
}
```

You can pipe this into other tools, archive it in CI, or diff snapshots to track how your dependency graph evolves over time.

---

## 6. Scan a Second Repo and Watch the Graph Grow

Keep the browser open (or run `beautiful serve` if you closed it) and scan another repo.

```bash
# Terminal 1 — server is already running, open a second terminal
beautiful serve

# Terminal 2
beautiful scan /path/to/another-service
```

Or scan directly (the scan command starts its own server if one is not running):

```bash
beautiful scan /path/to/another-service --no-open
```

The `--no-open` flag suppresses opening a new browser tab since you already have one open.

As the scan runs you will see the graph update live. New repo nodes appear, new integration nodes expand outward, and shared integrations (e.g. the same Postgres database used by two services) converge into a single node connected to both repos — making cross-service dependencies immediately visible.

---

## Next Steps

- Read the [Architecture](architecture.md) doc to understand how analysis and the WebSocket protocol work.
- Read the [API Reference](api-reference.md) for the full list of CLI flags and WebSocket message shapes.
- Read [Contributing](../CONTRIBUTING.md) to learn how to add a new static parser or integration type.
