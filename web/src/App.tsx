import { useState, useCallback } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { EcosystemGraph } from './components/EcosystemGraph';
import { RepoDetailPanel } from './components/RepoDetailPanel';
import { DatabaseERD } from './components/DatabaseERD';
import { ApiEndpoints } from './components/ApiEndpoints';
import type { GraphNode } from './types';

function StatusBar({ status }: { status: ReturnType<typeof useWebSocket>['status'] }) {
  if (status.phase === 'idle') return null;

  const messages: Record<string, string> = {
    started: `Scanning: ${'repoName' in status ? status.repoName : ''}`,
    progress: `${'message' in status ? status.message : ''}`,
    completed: `Done: ${'repoName' in status ? status.repoName : ''}`,
    error: `Error: ${'error' in status ? status.error : ''}`,
  };

  const colors: Record<string, string> = {
    started: '#60a5fa',
    progress: '#facc15',
    completed: '#34d399',
    error: '#f87171',
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: '16px',
        left: '16px',
        background: 'rgba(0,0,0,0.75)',
        border: `1px solid ${colors[status.phase] ?? '#333'}`,
        borderRadius: '8px',
        padding: '8px 14px',
        fontSize: '12px',
        color: colors[status.phase] ?? '#eee',
        zIndex: 100,
        backdropFilter: 'blur(4px)',
        maxWidth: '320px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {messages[status.phase]}
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        gap: '16px',
        color: '#555',
      }}
    >
      <h1
        style={{
          fontSize: '48px',
          fontWeight: 800,
          color: '#60a5fa',
          letterSpacing: '-0.03em',
          margin: 0,
        }}
      >
        beautiful
      </h1>
      <p style={{ fontSize: '16px', color: '#666', margin: 0 }}>
        Waiting for scan data…
      </p>
      <p style={{ fontSize: '13px', color: '#444', margin: 0, fontFamily: 'monospace' }}>
        Run <span style={{ color: '#94a3b8' }}>beautiful scan &lt;path&gt;</span> to get started
      </p>
    </div>
  );
}

export default function App() {
  const { graph, status } = useWebSocket();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [erdNodeId, setErdNodeId] = useState<string | null>(null);
  const [apiNodeId, setApiNodeId] = useState<string | null>(null);

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      if (!graph) return;
      const node = graph.nodes.find((n) => n.id === nodeId);
      if (!node) return;

      if (node.type === 'database') {
        setErdNodeId(nodeId);
        return;
      }
      if (node.type === 'api') {
        setApiNodeId(nodeId);
        return;
      }

      setSelectedId((prev) => (prev === nodeId ? null : nodeId));
    },
    [graph]
  );

  const selectedNode: GraphNode | undefined =
    graph?.nodes.find((n) => n.id === selectedId);

  const erdNode: GraphNode | undefined =
    erdNodeId != null ? graph?.nodes.find((n) => n.id === erdNodeId) : undefined;

  const apiNode: GraphNode | undefined =
    apiNodeId != null ? graph?.nodes.find((n) => n.id === apiNodeId) : undefined;

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      {/* Graph area */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <StatusBar status={status} />

        {graph && graph.nodes.length > 0 ? (
          <EcosystemGraph data={graph} onNodeClick={handleNodeClick} />
        ) : (
          <EmptyState />
        )}
      </div>

      {/* Detail panel */}
      {selectedNode && graph && (
        <RepoDetailPanel
          node={selectedNode}
          allNodes={graph.nodes}
          edges={graph.edges}
          onClose={() => setSelectedId(null)}
          onNodeSelect={(id) => setSelectedId(id)}
        />
      )}

      {/* ERD overlay */}
      {erdNode && graph && (
        <DatabaseERD
          dbNode={erdNode}
          allNodes={graph.nodes}
          edges={graph.edges}
          onClose={() => setErdNodeId(null)}
        />
      )}

      {/* API endpoints modal */}
      {apiNode && (
        <ApiEndpoints apiNode={apiNode} onClose={() => setApiNodeId(null)} />
      )}
    </div>
  );
}
