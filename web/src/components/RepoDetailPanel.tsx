import type { GraphNode, GraphEdge } from '../types';
import { IntegrationCard } from './IntegrationCard';

interface Props {
  node: GraphNode;
  allNodes: GraphNode[];
  edges: GraphEdge[];
  onClose: () => void;
  onNodeSelect: (nodeId: string) => void;
}

const GROUP_LABELS: Record<string, string> = {
  repo: 'Repositories',
  dependency: 'Dependencies',
  api: 'APIs',
  database: 'Databases',
  service: 'Services',
  queue: 'Queues',
  storage: 'Storage',
  auth: 'Auth',
};

export function RepoDetailPanel({ node, allNodes, edges, onClose, onNodeSelect }: Props) {
  // Find all connected node IDs
  const connectedIds = new Set<string>();
  for (const edge of edges) {
    if (edge.source === node.id) connectedIds.add(edge.target);
    else if (edge.target === node.id) connectedIds.add(edge.source);
  }

  const connectedNodes = allNodes.filter((n) => connectedIds.has(n.id) && n.id !== node.id);

  // Group by type
  const byType = new Map<string, GraphNode[]>();
  for (const n of connectedNodes) {
    const list = byType.get(n.type) ?? [];
    list.push(n);
    byType.set(n.type, list);
  }

  return (
    <div
      style={{
        width: '380px',
        flexShrink: 0,
        background: '#111',
        borderLeft: '1px solid #2a2a2a',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px',
          borderBottom: '1px solid #2a2a2a',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: '16px',
              fontWeight: 700,
              color: '#eee',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </div>
          <div
            style={{
              fontSize: '12px',
              color: '#888',
              marginTop: '4px',
              textTransform: 'capitalize',
            }}
          >
            {node.type} · {node.status}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: '1px solid #333',
            color: '#aaa',
            cursor: 'pointer',
            padding: '4px 10px',
            borderRadius: '6px',
            fontSize: '16px',
            flexShrink: 0,
            lineHeight: 1,
          }}
          aria-label="Close panel"
        >
          ×
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
        {connectedNodes.length === 0 ? (
          <div style={{ color: '#555', fontSize: '13px', textAlign: 'center', marginTop: '32px' }}>
            No integrations found for this node.
          </div>
        ) : (
          Array.from(byType.entries()).map(([type, nodes]) => (
            <div key={type} style={{ marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#888',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                {GROUP_LABELS[type] ?? type}
                <span
                  style={{
                    background: '#2a2a2a',
                    color: '#666',
                    borderRadius: '10px',
                    padding: '1px 7px',
                    fontSize: '11px',
                    fontWeight: 400,
                  }}
                >
                  {nodes.length}
                </span>
              </div>
              {nodes.map((n) => (
                <IntegrationCard
                  key={n.id}
                  node={n}
                  onClick={() => onNodeSelect(n.id)}
                />
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
