import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import '@xyflow/react/dist/style.css';
import { ReactFlow, Background, Controls, MiniMap, } from '@xyflow/react';
function buildERDData(dbNode, allNodes, edges) {
    // The database node itself is the central table
    const tables = [dbNode];
    // Find directly connected nodes that represent tables/entities
    const connectedIds = new Set();
    for (const edge of edges) {
        if (edge.source === dbNode.id)
            connectedIds.add(edge.target);
        else if (edge.target === dbNode.id)
            connectedIds.add(edge.source);
    }
    for (const n of allNodes) {
        if (connectedIds.has(n.id))
            tables.push(n);
    }
    const flowNodes = tables.map((table, i) => {
        const cols = table.metadata.columns ?? [];
        const tableData = {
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
                label: (_jsx(TableNode, { table: tableData })),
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
    const flowEdges = edges
        .filter((e) => connectedIds.has(e.source) || connectedIds.has(e.target) ||
        e.source === dbNode.id || e.target === dbNode.id)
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
function TableNode({ table }) {
    return (_jsxs("div", { style: { minWidth: '160px' }, children: [_jsx("div", { style: {
                    background: '#f97316',
                    color: '#0a0a0a',
                    fontWeight: 700,
                    fontSize: '13px',
                    padding: '6px 10px',
                    borderRadius: '6px 6px 0 0',
                }, children: table.label }), _jsx("div", { style: { padding: '6px 10px' }, children: table.columns.map((col, i) => (_jsxs("div", { style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        fontSize: '11px',
                        padding: '2px 0',
                        color: col.pk ? '#f97316' : '#ccc',
                    }, children: [_jsxs("span", { style: { fontWeight: col.pk ? 700 : 400 }, children: [col.pk ? '🔑 ' : '', col.name] }), _jsx("span", { style: { color: '#666', fontFamily: 'monospace' }, children: col.type })] }, i))) })] }));
}
export function DatabaseERD({ dbNode, allNodes, edges, onClose }) {
    const { nodes, edges: flowEdges } = buildERDData(dbNode, allNodes, edges);
    return (_jsxs("div", { style: {
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
        }, children: [_jsxs("div", { style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 20px',
                    background: '#111',
                    borderBottom: '1px solid #2a2a2a',
                    flexShrink: 0,
                }, children: [_jsxs("div", { children: [_jsxs("span", { style: { fontWeight: 700, fontSize: '16px', color: '#f97316' }, children: ["ERD \u2014", ' '] }), _jsx("span", { style: { fontSize: '16px', color: '#eee' }, children: dbNode.label })] }), _jsx("button", { onClick: onClose, style: {
                            background: 'none',
                            border: '1px solid #444',
                            color: '#aaa',
                            cursor: 'pointer',
                            padding: '6px 14px',
                            borderRadius: '6px',
                            fontSize: '14px',
                        }, children: "Close" })] }), _jsx("div", { style: { flex: 1 }, children: _jsxs(ReactFlow, { nodes: nodes, edges: flowEdges, fitView: true, colorMode: "dark", children: [_jsx(Background, { color: "#1a1a1a" }), _jsx(Controls, {}), _jsx(MiniMap, { nodeColor: "#f97316", maskColor: "rgba(0,0,0,0.7)" })] }) })] }));
}
