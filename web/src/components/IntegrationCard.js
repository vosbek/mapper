import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const CONFIDENCE_COLORS = {
    high: '#22c55e',
    medium: '#eab308',
    low: '#ef4444',
};
const TYPE_LABEL_COLORS = {
    repo: '#60a5fa',
    dependency: '#94a3b8',
    api: '#a78bfa',
    database: '#f97316',
    service: '#34d399',
    queue: '#facc15',
    storage: '#fb923c',
    auth: '#f472b6',
};
export function IntegrationCard({ node, onClick }) {
    const confidence = node.metadata.confidence;
    const version = node.metadata.version;
    const summary = node.metadata.summary;
    const sourceLocations = node.metadata.sourceLocations;
    const confidenceColor = confidence ? (CONFIDENCE_COLORS[confidence] ?? '#94a3b8') : undefined;
    const typeColor = TYPE_LABEL_COLORS[node.type] ?? '#94a3b8';
    return (_jsxs("div", { onClick: onClick, style: {
            background: '#1a1a2e',
            border: '1px solid #2a2a3e',
            borderRadius: '8px',
            padding: '12px',
            marginBottom: '8px',
            cursor: onClick ? 'pointer' : 'default',
            transition: 'border-color 0.15s',
        }, onMouseEnter: (e) => {
            if (onClick)
                e.currentTarget.style.borderColor = '#4a4a6e';
        }, onMouseLeave: (e) => {
            e.currentTarget.style.borderColor = '#2a2a3e';
        }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }, children: [_jsx("span", { style: { fontWeight: 600, fontSize: '14px', color: '#eee', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: node.label }), _jsx(Badge, { color: typeColor, children: node.type }), confidence && _jsx(Badge, { color: confidenceColor, children: confidence })] }), version && (_jsxs("div", { style: { fontSize: '12px', color: '#888', marginBottom: '4px' }, children: ["v", version] })), summary && (_jsx("div", { style: { fontSize: '12px', color: '#aaa', marginBottom: '6px', lineHeight: 1.4 }, children: summary })), sourceLocations && sourceLocations.length > 0 && (_jsxs("div", { style: { marginTop: '6px' }, children: [sourceLocations.slice(0, 3).map((loc, i) => (_jsxs("div", { style: {
                            fontSize: '11px',
                            color: '#666',
                            fontFamily: 'monospace',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }, children: [loc.file, loc.line != null ? `:${loc.line}` : ''] }, i))), sourceLocations.length > 3 && (_jsxs("div", { style: { fontSize: '11px', color: '#555' }, children: ["+", sourceLocations.length - 3, " more"] }))] }))] }));
}
function Badge({ color, children }) {
    return (_jsx("span", { style: {
            display: 'inline-block',
            padding: '2px 7px',
            borderRadius: '10px',
            fontSize: '11px',
            fontWeight: 500,
            background: `${color}22`,
            color,
            border: `1px solid ${color}55`,
            whiteSpace: 'nowrap',
            flexShrink: 0,
        }, children: children }));
}
