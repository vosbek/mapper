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

export interface Repo {
  id: number;
  name: string;
  path: string;
  url?: string;
  lastScanned?: string;
  scanStatus: ScanStatus;
  metadata: {
    language?: string;
    framework?: string;
    description?: string;
  };
}

export interface Integration {
  id: number;
  repoId: number;
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  status: IntegrationStatus;
  metadata: Record<string, unknown>;
  sourceLocations: SourceLocation[];
}

export interface Connection {
  id: number;
  sourceRepoId: number;
  targetIntegrationId?: number;
  targetRepoId?: number;
  relationship: ConnectionRelationship;
  confidence: Confidence;
  evidence: Record<string, unknown>;
}

export interface AnalysisCacheEntry {
  repoId: number;
  fileHash: string;
  analysisResult: string;
  timestamp: string;
}

// What static/claude analyzers return before DB persistence
export interface DiscoveredIntegration {
  name: string;
  type: IntegrationType;
  version?: string;
  summary?: string;
  usageDescription?: string;
  confidence: Confidence;
  metadata: Record<string, unknown>;
  sourceLocations: SourceLocation[];
}

// Graph shape for the web UI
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

// WebSocket message types
export type WSMessage =
  | { type: 'graph:update'; data: GraphData }
  | { type: 'scan:started'; repoName: string }
  | { type: 'scan:progress'; message: string }
  | { type: 'scan:completed'; repoName: string }
  | { type: 'scan:error'; error: string };
