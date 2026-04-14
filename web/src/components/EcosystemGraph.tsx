import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { GraphData, GraphNode, GraphEdge } from '../types';

interface Props {
  data: GraphData;
  onNodeClick: (nodeId: string) => void;
}

const NODE_COLORS: Record<string, string> = {
  repo: '#60a5fa',
  dependency: '#94a3b8',
  api: '#a78bfa',
  database: '#f97316',
  service: '#34d399',
  queue: '#facc15',
  storage: '#fb923c',
  auth: '#f472b6',
};

const NODE_RADIUS: Record<string, number> = {
  repo: 28,
};

function getRadius(type: string): number {
  return NODE_RADIUS[type] ?? 18;
}

function getColor(type: string): string {
  return NODE_COLORS[type] ?? '#94a3b8';
}

// D3 simulation node type
interface SimNode extends GraphNode {
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
  vx?: number;
  vy?: number;
}

// D3 simulation link type
interface SimLink {
  source: SimNode | string;
  target: SimNode | string;
  relationship: GraphEdge['relationship'];
  confidence: GraphEdge['confidence'];
}

export function EcosystemGraph({ data, onNodeClick }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const container = containerRef.current;
    if (!svg || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // Clear previous render
    d3.select(svg).selectAll('*').remove();

    const svgSel = d3
      .select(svg)
      .attr('width', width)
      .attr('height', height)
      .style('background', '#0a0a0a');

    // Root group for zoom/pan
    const g = svgSel.append('g');

    // Zoom behaviour
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        g.attr('transform', event.transform.toString());
      });

    svgSel.call(zoom);

    // Prepare simulation data (deep copy so D3 can mutate)
    const nodes: SimNode[] = data.nodes.map((n) => ({ ...n }));
    const nodeById = new Map<string, SimNode>(nodes.map((n) => [n.id, n]));

    const links: SimLink[] = data.edges
      .map((e) => ({
        source: nodeById.get(e.source) ?? e.source,
        target: nodeById.get(e.target) ?? e.target,
        relationship: e.relationship,
        confidence: e.confidence,
      }));

    // Arrow marker
    svgSel
      .append('defs')
      .append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', 22)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 8)
      .attr('markerHeight', 8)
      .append('svg:path')
      .attr('d', 'M 0,-5 L 10,0 L 0,5')
      .attr('fill', '#555')
      .style('stroke', 'none');

    // Force simulation
    const simulation = d3
      .forceSimulation<SimNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<SimNode, SimLink>(links)
          .id((d) => d.id)
          .distance(120)
          .strength(0.5)
      )
      .force('charge', d3.forceManyBody<SimNode>().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<SimNode>().radius((d) => getRadius(d.type) + 10));

    // Edges
    const linkSel = g
      .append('g')
      .selectAll<SVGLineElement, SimLink>('line')
      .data(links)
      .enter()
      .append('line')
      .attr('stroke', '#333')
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#arrowhead)');

    // Node groups
    const nodeSel = g
      .append('g')
      .selectAll<SVGGElement, SimNode>('g')
      .data(nodes)
      .enter()
      .append('g')
      .style('cursor', 'pointer')
      .on('click', (_event: MouseEvent, d: SimNode) => {
        onNodeClick(d.id);
      });

    // Drag behaviour
    const drag = d3
      .drag<SVGGElement, SimNode>()
      .on('start', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d: SimNode) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d: SimNode) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event: d3.D3DragEvent<SVGGElement, SimNode, SimNode>, d: SimNode) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeSel.call(drag as any);

    // Circles
    nodeSel
      .append('circle')
      .attr('r', (d: SimNode) => getRadius(d.type))
      .attr('fill', (d: SimNode) => getColor(d.type))
      .attr('fill-opacity', 0.9)
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.3);

    // Labels
    nodeSel
      .append('text')
      .text((d: SimNode) => d.label)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: SimNode) => getRadius(d.type) + 14)
      .attr('fill', '#ccc')
      .attr('font-size', '11px')
      .attr('pointer-events', 'none')
      .style('user-select', 'none');

    // Tick
    simulation.on('tick', () => {
      linkSel
        .attr('x1', (d: SimLink) => ((d.source as SimNode).x ?? 0))
        .attr('y1', (d: SimLink) => ((d.source as SimNode).y ?? 0))
        .attr('x2', (d: SimLink) => ((d.target as SimNode).x ?? 0))
        .attr('y2', (d: SimLink) => ((d.target as SimNode).y ?? 0));

      nodeSel.attr('transform', (d: SimNode) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    // Cleanup
    return () => {
      simulation.stop();
    };
  }, [data, onNodeClick]);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg ref={svgRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}
