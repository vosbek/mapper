import '@xyflow/react/dist/style.css';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
} from '@xyflow/react';
import type { GraphNode, GraphEdge } from '../types';

interface Props {
  dbNode: GraphNode;
  allNodes: GraphNode[];
  edges: GraphEdge[];
  onClose: () => void;
}

interface TableData {
  label: string;
  columns: Array<{ name: string; type: string; pk?: boolean }>;
}

function buildERDData(
  dbNode: GraphNode,
  allNodes: GraphNode[],
  edges: GraphEdge[]
): { nodes: Node[]; edges: Edge[] } {
  // The database node itself is the central table
  const tables: GraphNode[] = [dbNode];

  // Find directly connected nodes that represent tables/entities
  const connectedIds = new Set<string>();
  for (const edge of edges) {
    if (edge.source === dbNode.id) connectedIds.add(edge.target);
    else if (edge.target === dbNode.id) connectedIds.add(edge.source);
  }

  for (const n of allNodes) {
    if (connectedIds.has(n.id)) tables.push(n);
  }

  const flowNodes: Node[] = tables.map((table, i) => {
    const cols = (table.metadata.columns as Array<{ name: string; type: string; pk?: boolean }>) ?? [];
    const tableData: TableData = {
      label: table.label,
      columns: cols.length > 0 ? cols : [{ name: 'id', type: 'INTEGER', pk: true }],
    };

    const angle = tables.length > 1 ? (2 * Math.PI * i) / tables.length : 0;
    const radius = tables.length > 1 ? 250 : 0;

    return {
      id: table.id,
      type: 'default',
      position: {
        x: 300 + radius * Math.cos(angle),
        y: 300 + radius * Math.sin(angle),
      },
      data: {
        label: (
          <TableNode table={tableData} />
        ),
      },
      style: {
        background: '#1a1a1a',
        border: '2px solid #f97316',
        borderRadius: '8px',
        padding: '0',
        minWidth: '180px',
      },
    };
  });

  const flowEdges: Edge[] = edges
    .filter(
      (e) =>
        connectedIds.has(e.source) || connectedIds.has(e.target) ||
        e.source === dbNode.id || e.target === dbNode.id
    )
    .map((e, i) => ({
      id: `erd-edge-${i}`,
      source: e.source,
      target: e.target,
      label: e.relationship,
      style: { stroke: '#f97316', strokeWidth: 1.5 },
      labelStyle: { fill: '#aaa', fontSize: 10 },
    }));

  return { nodes: flowNodes, edges: flowEdges };
}

function TableNode({ table }: { table: TableData }) {
  return (
    <div style={{ minWidth: '160px' }}>
      <div
        style={{
          background: '#f97316',
          color: '#0a0a0a',
          fontWeight: 700,
          fontSize: '13px',
          padding: '6px 10px',
          borderRadius: '6px 6px 0 0',
        }}
      >
        {table.label}
      </div>
      <div style={{ padding: '6px 10px' }}>
        {table.columns.map((col, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '12px',
              fontSize: '11px',
              padding: '2px 0',
              color: col.pk ? '#f97316' : '#ccc',
            }}
          >
            <span style={{ fontWeight: col.pk ? 700 : 400 }}>
              {col.pk ? '🔑 ' : ''}{col.name}
            </span>
            <span style={{ color: '#666', fontFamily: 'monospace' }}>{col.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DatabaseERD({ dbNode, allNodes, edges, onClose }: Props) {
  const { nodes, edges: flowEdges } = buildERDData(dbNode, allNodes, edges);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.85)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 20px',
          background: '#111',
          borderBottom: '1px solid #2a2a2a',
          flexShrink: 0,
        }}
      >
        <div>
          <span style={{ fontWeight: 700, fontSize: '16px', color: '#f97316' }}>
            ERD —{' '}
          </span>
          <span style={{ fontSize: '16px', color: '#eee' }}>{dbNode.label}</span>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: '1px solid #444',
            color: '#aaa',
            cursor: 'pointer',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '14px',
          }}
        >
          Close
        </button>
      </div>

      {/* React Flow canvas */}
      <div style={{ flex: 1 }}>
        <ReactFlow
          nodes={nodes}
          edges={flowEdges}
          fitView
          colorMode="dark"
        >
          <Background color="#1a1a1a" />
          <Controls />
          <MiniMap
            nodeColor="#f97316"
            maskColor="rgba(0,0,0,0.7)"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
