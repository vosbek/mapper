import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useCallback } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { EcosystemGraph } from './components/EcosystemGraph';
import { RepoDetailPanel } from './components/RepoDetailPanel';
import { DatabaseERD } from './components/DatabaseERD';
import { ApiEndpoints } from './components/ApiEndpoints';
function StatusBar({ status }) {
    if (status.phase === 'idle')
        return null;
    const messages = {
        started: `Scanning: ${'repoName' in status ? status.repoName : ''}`,
        progress: `${'message' in status ? status.message : ''}`,
        completed: `Done: ${'repoName' in status ? status.repoName : ''}`,
        error: `Error: ${'error' in status ? status.error : ''}`,
    };
    const colors = {
        started: '#60a5fa',
        progress: '#facc15',
        completed: '#34d399',
        error: '#f87171',
    };
    return (_jsx("div", { style: {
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
        }, children: messages[status.phase] }));
}
function EmptyState() {
    return (_jsxs("div", { style: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            gap: '16px',
            color: '#555',
        }, children: [_jsx("h1", { style: {
                    fontSize: '48px',
                    fontWeight: 800,
                    color: '#60a5fa',
                    letterSpacing: '-0.03em',
                    margin: 0,
                }, children: "beautiful" }), _jsx("p", { style: { fontSize: '16px', color: '#666', margin: 0 }, children: "Waiting for scan data\u2026" }), _jsxs("p", { style: { fontSize: '13px', color: '#444', margin: 0, fontFamily: 'monospace' }, children: ["Run ", _jsx("span", { style: { color: '#94a3b8' }, children: "beautiful scan <path>" }), " to get started"] })] }));
}
export default function App() {
    const { graph, status } = useWebSocket();
    const [selectedId, setSelectedId] = useState(null);
    const [erdNodeId, setErdNodeId] = useState(null);
    const [apiNodeId, setApiNodeId] = useState(null);
    const handleNodeClick = useCallback((nodeId) => {
        if (!graph)
            return;
        const node = graph.nodes.find((n) => n.id === nodeId);
        if (!node)
            return;
        if (node.type === 'database') {
            setErdNodeId(nodeId);
            return;
        }
        if (node.type === 'api') {
            setApiNodeId(nodeId);
            return;
        }
        setSelectedId((prev) => (prev === nodeId ? null : nodeId));
    }, [graph]);
    const selectedNode = graph?.nodes.find((n) => n.id === selectedId);
    const erdNode = erdNodeId != null ? graph?.nodes.find((n) => n.id === erdNodeId) : undefined;
    const apiNode = apiNodeId != null ? graph?.nodes.find((n) => n.id === apiNodeId) : undefined;
    return (_jsxs("div", { style: { display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }, children: [_jsxs("div", { style: { flex: 1, position: 'relative', overflow: 'hidden' }, children: [_jsx(StatusBar, { status: status }), graph && graph.nodes.length > 0 ? (_jsx(EcosystemGraph, { data: graph, onNodeClick: handleNodeClick })) : (_jsx(EmptyState, {}))] }), selectedNode && graph && (_jsx(RepoDetailPanel, { node: selectedNode, allNodes: graph.nodes, edges: graph.edges, onClose: () => setSelectedId(null), onNodeSelect: (id) => setSelectedId(id) })), erdNode && graph && (_jsx(DatabaseERD, { dbNode: erdNode, allNodes: graph.nodes, edges: graph.edges, onClose: () => setErdNodeId(null) })), apiNode && (_jsx(ApiEndpoints, { apiNode: apiNode, onClose: () => setApiNodeId(null) }))] }));
}
