import { useState, useEffect, useCallback, useRef } from 'react';
import type { GraphData, WSMessage, ScanStatusState } from '../types';

interface UseWebSocketReturn {
  graph: GraphData | null;
  status: ScanStatusState;
  requestExplore: (path: string) => void;
}

export function useWebSocket(): UseWebSocketReturn {
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [status, setStatus] = useState<ScanStatusState>({ phase: 'idle' });
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}`;

    function connect() {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data as string) as WSMessage;
          switch (msg.type) {
            case 'graph:update':
              setGraph(msg.data);
              break;
            case 'scan:started':
              setStatus({ phase: 'started', repoName: msg.repoName });
              break;
            case 'scan:progress':
              setStatus({ phase: 'progress', message: msg.message });
              break;
            case 'scan:completed':
              setStatus({ phase: 'completed', repoName: msg.repoName });
              break;
            case 'scan:error':
              setStatus({ phase: 'error', error: msg.error });
              break;
          }
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        // Reconnect after 3 seconds
        setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      wsRef.current?.close();
    };
  }, []);

  const requestExplore = useCallback((path: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'explore', path }));
    }
  }, []);

  return { graph, status, requestExplore };
}
