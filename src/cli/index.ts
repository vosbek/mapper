#!/usr/bin/env node
import { Command } from 'commander';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { getDb } from '../db/index.js';
import { createAppServer } from './server.js';
import { runScan } from './commands/scan.js';
import { runExplore } from './commands/explore.js';
import { runServe } from './commands/serve.js';
import { runExport } from './commands/export.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const program = new Command();

program
  .name('beautiful')
  .description('Visualise your service dependencies')
  .version('0.0.1');

program
  .command('scan <path>')
  .description('Scan a repository for integrations')
  .option('--skip-claude', 'Skip Claude analysis', false)
  .option('--port <number>', 'Port for the web server', '3000')
  .option('--no-open', 'Do not open browser after scan')
  .action(async (repoPath: string, opts: { skipClaude: boolean; port: string; open: boolean }) => {
    const db = getDb();
    const webDistPath = join(__dirname, '../../web/dist');
    const server = createAppServer(webDistPath);
    const port = parseInt(opts.port, 10);

    const url = await server.start(port);
    console.log(`Server running at ${url}`);

    if (opts.open !== false) {
      try {
        const { default: open } = await import('open');
        await open(url);
      } catch {
        // ignore open errors
      }
    }

    await runScan(repoPath, db, server, {
      skipClaude: opts.skipClaude,
      onProgress: (msg) => console.log(msg),
    });
  });

program
  .command('explore <name-or-id>')
  .description('Explore an integration by name or ID')
  .option('--skip-claude', 'Skip Claude analysis', false)
  .action((nameOrId: string, opts: { skipClaude: boolean }) => {
    const db = getDb();
    runExplore(nameOrId, db, { skipClaude: opts.skipClaude });
  });

program
  .command('serve')
  .description('Start the web server')
  .option('--port <number>', 'Port for the web server', '3000')
  .action(async (opts: { port: string }) => {
    const db = getDb();
    const webDistPath = join(__dirname, '../../web/dist');
    const server = createAppServer(webDistPath);
    const port = parseInt(opts.port, 10);
    await runServe(db, server, { port });
  });

program
  .command('export')
  .description('Export graph data to a file')
  .option('-o, --output <file>', 'Output file path', 'beautiful-graph.json')
  .option('-f, --format <format>', 'Output format (json)', 'json')
  .action((opts: { output: string; format: string }) => {
    const db = getDb();
    runExport(db, { output: opts.output, format: opts.format as 'json' });
  });

program.parse(process.argv);
