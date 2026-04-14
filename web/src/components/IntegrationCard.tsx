import type { GraphNode } from '../types';

interface Props {
  node: GraphNode;
  onClick?: () => void;
}

const CONFIDENCE_COLORS: Record<string, string> = {
  high: '#22c55e',
  medium: '#eab308',
  low: '#ef4444',
};

const TYPE_LABEL_COLORS: Record<string, string> = {
  repo: '#60a5fa',
  dependency: '#94a3b8',
  api: '#a78bfa',
  database: '#f97316',
  service: '#34d399',
  queue: '#facc15',
  storage: '#fb923c',
  auth: '#f472b6',
};

export function IntegrationCard({ node, onClick }: Props) {
  const confidence = node.metadata.confidence as string | undefined;
  const version = node.metadata.version as string | undefined;
  const summary = node.metadata.summary as string | undefined;
  const sourceLocations = node.metadata.sourceLocations as Array<{ file: string; line?: number }> | undefined;

  const confidenceColor = confidence ? (CONFIDENCE_COLORS[confidence] ?? '#94a3b8') : undefined;
  const typeColor = TYPE_LABEL_COLORS[node.type] ?? '#94a3b8';

  return (
    <div
      onClick={onClick}
      style={{
        background: '#1a1a2e',
        border: '1px solid #2a2a3e',
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '8px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s',
      }}
      onMouseEnter={(e) => {
        if (onClick) (e.currentTarget as HTMLDivElement).style.borderColor = '#4a4a6e';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = '#2a2a3e';
      }}
    >
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
        <span style={{ fontWeight: 600, fontSize: '14px', color: '#eee', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {node.label}
        </span>
        <Badge color={typeColor}>{node.type}</Badge>
        {confidence && <Badge color={confidenceColor!}>{confidence}</Badge>}
      </div>

      {/* Version */}
      {version && (
        <div style={{ fontSize: '12px', color: '#888', marginBottom: '4px' }}>
          v{version}
        </div>
      )}

      {/* Summary */}
      {summary && (
        <div style={{ fontSize: '12px', color: '#aaa', marginBottom: '6px', lineHeight: 1.4 }}>
          {summary}
        </div>
      )}

      {/* Source locations */}
      {sourceLocations && sourceLocations.length > 0 && (
        <div style={{ marginTop: '6px' }}>
          {sourceLocations.slice(0, 3).map((loc, i) => (
            <div
              key={i}
              style={{
                fontSize: '11px',
                color: '#666',
                fontFamily: 'monospace',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {loc.file}{loc.line != null ? `:${loc.line}` : ''}
            </div>
          ))}
          {sourceLocations.length > 3 && (
            <div style={{ fontSize: '11px', color: '#555' }}>
              +{sourceLocations.length - 3} more
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      style={{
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
      }}
    >
      {children}
    </span>
  );
}
