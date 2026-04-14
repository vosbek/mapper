import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const METHOD_COLORS = {
    GET: { bg: '#16a34a22', color: '#22c55e' },
    POST: { bg: '#1d4ed822', color: '#60a5fa' },
    PUT: { bg: '#a1620022', color: '#fbbf24' },
    PATCH: { bg: '#a1620022', color: '#fbbf24' },
    DELETE: { bg: '#dc262622', color: '#f87171' },
    HEAD: { bg: '#6b728022', color: '#94a3b8' },
    OPTIONS: { bg: '#6b728022', color: '#94a3b8' },
};
function getMethodStyle(method) {
    return METHOD_COLORS[method.toUpperCase()] ?? { bg: '#33333322', color: '#aaa' };
}
export function ApiEndpoints({ apiNode, onClose }) {
    const rawEndpoints = apiNode.metadata.endpoints;
    // If no endpoints in metadata, generate a placeholder list
    const endpoints = rawEndpoints && rawEndpoints.length > 0
        ? rawEndpoints
        : [
            { method: 'GET', path: '/', description: 'Health check / root' },
            { method: 'GET', path: '/status', description: 'Service status' },
        ];
    return (_jsx("div", { style: {
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
        }, onClick: (e) => {
            if (e.target === e.currentTarget)
                onClose();
        }, children: _jsxs("div", { style: {
                background: '#111',
                border: '1px solid #2a2a2a',
                borderRadius: '12px',
                width: '600px',
                maxWidth: '95vw',
                maxHeight: '80vh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
            }, children: [_jsxs("div", { style: {
                        padding: '16px 20px',
                        borderBottom: '1px solid #2a2a2a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }, children: [_jsxs("div", { children: [_jsx("span", { style: { fontWeight: 700, fontSize: '15px', color: '#a78bfa' }, children: "API \u2014 " }), _jsx("span", { style: { fontSize: '15px', color: '#eee' }, children: apiNode.label })] }), _jsx("button", { onClick: onClose, style: {
                                background: 'none',
                                border: '1px solid #333',
                                color: '#aaa',
                                cursor: 'pointer',
                                padding: '4px 12px',
                                borderRadius: '6px',
                                fontSize: '14px',
                            }, children: "Close" })] }), _jsx("div", { style: { flex: 1, overflowY: 'auto', padding: '12px 20px' }, children: endpoints.length === 0 ? (_jsx("div", { style: { color: '#555', fontSize: '13px', textAlign: 'center', padding: '32px' }, children: "No endpoints available." })) : (endpoints.map((ep, i) => {
                        const style = getMethodStyle(ep.method);
                        return (_jsxs("div", { style: {
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '12px',
                                padding: '10px 0',
                                borderBottom: i < endpoints.length - 1 ? '1px solid #1e1e1e' : 'none',
                            }, children: [_jsx("span", { style: {
                                        display: 'inline-block',
                                        padding: '3px 8px',
                                        borderRadius: '6px',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        background: style.bg,
                                        color: style.color,
                                        border: `1px solid ${style.color}55`,
                                        minWidth: '60px',
                                        textAlign: 'center',
                                        flexShrink: 0,
                                        letterSpacing: '0.04em',
                                    }, children: ep.method.toUpperCase() }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: {
                                                fontFamily: 'monospace',
                                                fontSize: '13px',
                                                color: '#ddd',
                                                wordBreak: 'break-all',
                                            }, children: ep.path }), ep.description && (_jsx("div", { style: { fontSize: '12px', color: '#666', marginTop: '3px' }, children: ep.description }))] })] }, i));
                    })) })] }) }));
}
