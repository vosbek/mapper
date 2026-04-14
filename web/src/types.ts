export type IntegrationType =
  | 'dependency'
  | 'api'
  | 'database'
  | 'service'
  | 'queue'
  | 'storage'
  | 'auth';

export type IntegrationStatus = 'discovered' | 'analyzed' | 'unmapped';

export type Confidence = 'high' | 'medium' | 'low';

export type ConnectionRelationship =
  | 'depends_on'
  | 'calls_api'
  | 'reads_from'
  | 'writes_to'
  | 'publishes_to'
  | 'subscribes_to'
  | 'authenticates_with';

export type ScanStatus = 'pending' | 'scanning' | 'completed' | 'failed';

export interface SourceLocation {
  file: string;
  line?: number;
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'repo' | IntegrationType;
  status: IntegrationStatus | ScanStatus;
  metadata: Record<string, unknown>;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: ConnectionRelationship;
  confidence: Confidence;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type WSMessage =
  | { type: 'graph:update'; data: GraphData }
  | { type: 'scan:started'; repoName: string }
  | { type: 'scan:progress'; message: string }
  | { type: 'scan:completed'; repoName: string }
  | { type: 'scan:error'; error: string };

export type ScanStatusState =
  | { phase: 'idle' }
  | { phase: 'started'; repoName: string }
  | { phase: 'progress'; message: string }
  | { phase: 'completed'; repoName: string }
  | { phase: 'error'; error: string };
