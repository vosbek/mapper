import { writeFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { buildGraphData } from '../../graph/transform.js';

export interface ExportOptions {
  output?: string;
  format?: 'json';
}

export function runExport(
  db: Database.Database,
  options: ExportOptions = {}
): void {
  const { output = 'beautiful-graph.json', format = 'json' } = options;

  const graphData = buildGraphData(db);

  if (format === 'json') {
    const json = JSON.stringify(graphData, null, 2);
    writeFileSync(output, json, 'utf-8');
    console.log(`Graph exported to ${output}`);
  } else {
    throw new Error(`Unsupported format: ${format}`);
  }
}
