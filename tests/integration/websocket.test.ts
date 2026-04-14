import { describe, it, expect, afterEach } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../../src/cli/server.js';
import type { AppServer } from '../../src/cli/server.js';
import type { WSMessage } from '../../src/types.js';

let server: AppServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function waitForMessage(ws: WebSocket): Promise<unknown> {
  return new Promise((resolve, reject) => {
    ws.once('message', (data) => {
      try {
        resolve(JSON.parse(data.toString()));
      } catch (e) {
        reject(e);
      }
    });
    ws.once('error', reject);
  });
}

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    ws.once('open', resolve);
    ws.once('error', reject);
  });
}

describe('WebSocket server', () => {
  it('broadcasts a message to connected clients', async () => {
    server = createAppServer('/nonexistent/path');
    const url = await server.start(0);

    // Extract port from url
    const port = new URL(url).port;
    const wsUrl = `ws://localhost:${port}`;

    const ws = new WebSocket(wsUrl);
    await waitForOpen(ws);

    const messagePromise = waitForMessage(ws);

    const msg: WSMessage = { type: 'scan:progress', message: 'hello world' };
    server.broadcast(msg);

    const received = await messagePromise;
    expect(received).toEqual(msg);

    ws.close();
  });

  it('sends onConnect message to newly connected client', async () => {
    server = createAppServer('/nonexistent/path');

    const testMessage: WSMessage = {
      type: 'graph:update',
      data: { nodes: [], edges: [] },
    };

    server.setOnConnect((ws) => {
      ws.send(JSON.stringify(testMessage));
    });

    const url = await server.start(0);
    const port = new URL(url).port;
    const wsUrl = `ws://localhost:${port}`;

    const ws = new WebSocket(wsUrl);
    const messagePromise = waitForMessage(ws);

    const received = await messagePromise;
    expect(received).toEqual(testMessage);

    ws.close();
  });

  it('handles multiple clients', async () => {
    server = createAppServer('/nonexistent/path');
    const url = await server.start(0);
    const port = new URL(url).port;
    const wsUrl = `ws://localhost:${port}`;

    const ws1 = new WebSocket(wsUrl);
    const ws2 = new WebSocket(wsUrl);

    await Promise.all([waitForOpen(ws1), waitForOpen(ws2)]);

    const msg1Promise = waitForMessage(ws1);
    const msg2Promise = waitForMessage(ws2);

    const msg: WSMessage = { type: 'scan:completed', repoName: 'test-repo' };
    server.broadcast(msg);

    const [received1, received2] = await Promise.all([msg1Promise, msg2Promise]);
    expect(received1).toEqual(msg);
    expect(received2).toEqual(msg);

    ws1.close();
    ws2.close();
  });

  it('removes disconnected clients from broadcast list', async () => {
    server = createAppServer('/nonexistent/path');
    const url = await server.start(0);
    const port = new URL(url).port;
    const wsUrl = `ws://localhost:${port}`;

    const ws = new WebSocket(wsUrl);
    await waitForOpen(ws);

    // Close the client
    ws.close();

    // Wait briefly for close to propagate
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Broadcasting should not throw even with closed client
    expect(() =>
      server!.broadcast({ type: 'scan:progress', message: 'after close' })
    ).not.toThrow();
  });
});
