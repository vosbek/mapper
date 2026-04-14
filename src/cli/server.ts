import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { WSMessage } from '../types.js';

export interface AppServer {
  start(port: number): Promise<string>;
  broadcast(message: WSMessage): void;
  setOnConnect(handler: (ws: WebSocket) => void): void;
  stop(): void;
}

export function createAppServer(webDistPath: string): AppServer {
  const clients = new Set<WebSocket>();
  let onConnectHandler: ((ws: WebSocket) => void) | null = null;

  const httpServer = createServer((req, res) => {
    const urlPath = req.url === '/' ? '/index.html' : req.url!;
    const filePath = join(webDistPath, urlPath);
    if (existsSync(filePath)) {
      const ext = filePath.split('.').pop();
      const contentTypes: Record<string, string> = {
        html: 'text/html', js: 'application/javascript', css: 'text/css',
        json: 'application/json', svg: 'image/svg+xml', png: 'image/png',
      };
      res.writeHead(200, { 'Content-Type': contentTypes[ext!] ?? 'application/octet-stream' });
      res.end(readFileSync(filePath));
    } else {
      const indexPath = join(webDistPath, 'index.html');
      if (existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(readFileSync(indexPath));
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    }
  });

  const wss = new WebSocketServer({ server: httpServer });
  wss.on('connection', (ws) => {
    clients.add(ws);
    onConnectHandler?.(ws);
    ws.on('close', () => clients.delete(ws));
  });

  return {
    start(port: number): Promise<string> {
      return new Promise((resolve) => {
        httpServer.listen(port, () => {
          const addr = httpServer.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve(`http://localhost:${actualPort}`);
        });
      });
    },
    broadcast(message: WSMessage): void {
      const data = JSON.stringify(message);
      for (const client of clients) {
        if (client.readyState === WebSocket.OPEN) client.send(data);
      }
    },
    setOnConnect(handler: (ws: WebSocket) => void): void {
      onConnectHandler = handler;
    },
    stop(): void {
      wss.close();
      httpServer.close();
    },
  };
}
