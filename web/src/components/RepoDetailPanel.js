import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { IntegrationCard } from './IntegrationCard';
const GROUP_LABELS = {
    repo: 'Repositories',
    dependency: 'Dependencies',
    api: 'APIs',
    database: 'Databases',
    service: 'Services',
    queue: 'Queues',
    storage: 'Storage',
    auth: 'Auth',
};
export function RepoDetailPanel({ node, allNodes, edges, onClose, onNodeSelect }) {
    // Find all connected node IDs
    const connectedIds = new Set();
    for (const edge of edges) {
        if (edge.source === node.id)
            connectedIds.add(edge.target);
        else if (edge.target === node.id)
            connectedIds.add(edge.source);
    }
    const connectedNodes = allNodes.filter((n) => connectedIds.has(n.id) && n.id !== node.id);
    // Group by type
    const byType = new Map();
    for (const n of connectedNodes) {
        const list = byType.get(n.type) ?? [];
        list.push(n);
        byType.set(n.type, list);
    }
    return (_jsxs("div", { style: {
            width: '380px',
            flexShrink: 0,
            background: '#111',
            borderLeft: '1px solid #2a2a2a',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflow: 'hidden',
        }, children: [_jsxs("div", { style: {
                    padding: '16px',
                    borderBottom: '1px solid #2a2a2a',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                }, children: [_jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: {
                                    fontSize: '16px',
                                    fontWeight: 700,
                                    color: '#eee',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }, children: node.label }), _jsxs("div", { style: {
                                    fontSize: '12px',
                                    color: '#888',
                                    marginTop: '4px',
                                    textTransform: 'capitalize',
                                }, children: [node.type, " \u00B7 ", node.status] })] }), _jsx("button", { onClick: onClose, style: {
                            background: 'none',
                            border: '1px solid #333',
                            color: '#aaa',
                            cursor: 'pointer',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '16px',
                            flexShrink: 0,
                            lineHeight: 1,
                        }, "aria-label": "Close panel", children: "\u00D7" })] }), _jsx("div", { style: { flex: 1, overflowY: 'auto', padding: '16px' }, children: connectedNodes.length === 0 ? (_jsx("div", { style: { color: '#555', fontSize: '13px', textAlign: 'center', marginTop: '32px' }, children: "No integrations found for this node." })) : (Array.from(byType.entries()).map(([type, nodes]) => (_jsxs("div", { style: { marginBottom: '20px' }, children: [_jsxs("div", { style: {
                                fontSize: '12px',
                                fontWeight: 600,
                                color: '#888',
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                marginBottom: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                            }, children: [GROUP_LABELS[type] ?? type, _jsx("span", { style: {
                                        background: '#2a2a2a',
                                        color: '#666',
                                        borderRadius: '10px',
                                        padding: '1px 7px',
                                        fontSize: '11px',
                                        fontWeight: 400,
                                    }, children: nodes.length })] }), nodes.map((n) => (_jsx(IntegrationCard, { node: n, onClick: () => onNodeSelect(n.id) }, n.id)))] }, type)))) })] }));
}
