import Database from 'better-sqlite3';
import type { AppServer } from '../server.js';
import { buildGraphData } from '../../graph/transform.js';

export interface ServeOptions {
  port?: number;
}

export async function runServe(
  db: Database.Database,
  server: AppServer,
  options: ServeOptions = {}
): Promise<string> {
  const { port = 3000 } = options;

  // Send current graph to newly connecting clients
  server.setOnConnect((ws) => {
    const graphData = buildGraphData(db);
    const message = JSON.stringify({ type: 'graph:update', data: graphData });
    ws.send(message);
  });

  const url = await server.start(port);
  console.log(`Beautiful server running at ${url}`);
  return url;
}
