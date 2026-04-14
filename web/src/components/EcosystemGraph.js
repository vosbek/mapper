import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
const NODE_COLORS = {
    repo: '#60a5fa',
    dependency: '#94a3b8',
    api: '#a78bfa',
    database: '#f97316',
    service: '#34d399',
    queue: '#facc15',
    storage: '#fb923c',
    auth: '#f472b6',
};
const NODE_RADIUS = {
    repo: 28,
};
function getRadius(type) {
    return NODE_RADIUS[type] ?? 18;
}
function getColor(type) {
    return NODE_COLORS[type] ?? '#94a3b8';
}
export function EcosystemGraph({ data, onNodeClick }) {
    const svgRef = useRef(null);
    const containerRef = useRef(null);
    useEffect(() => {
        const svg = svgRef.current;
        const container = containerRef.current;
        if (!svg || !container)
            return;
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
            .zoom()
            .scaleExtent([0.1, 4])
            .on('zoom', (event) => {
            g.attr('transform', event.transform.toString());
        });
        svgSel.call(zoom);
        // Prepare simulation data (deep copy so D3 can mutate)
        const nodes = data.nodes.map((n) => ({ ...n }));
        const nodeById = new Map(nodes.map((n) => [n.id, n]));
        const links = data.edges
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
            .forceSimulation(nodes)
            .force('link', d3
            .forceLink(links)
            .id((d) => d.id)
            .distance(120)
            .strength(0.5))
            .force('charge', d3.forceManyBody().strength(-400))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius((d) => getRadius(d.type) + 10));
        // Edges
        const linkSel = g
            .append('g')
            .selectAll('line')
            .data(links)
            .enter()
            .append('line')
            .attr('stroke', '#333')
            .attr('stroke-width', 1.5)
            .attr('marker-end', 'url(#arrowhead)');
        // Node groups
        const nodeSel = g
            .append('g')
            .selectAll('g')
            .data(nodes)
            .enter()
            .append('g')
            .style('cursor', 'pointer')
            .on('click', (_event, d) => {
            onNodeClick(d.id);
        });
        // Drag behaviour
        const drag = d3
            .drag()
            .on('start', (event, d) => {
            if (!event.active)
                simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
        })
            .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
        })
            .on('end', (event, d) => {
            if (!event.active)
                simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
        });
        nodeSel.call(drag);
        // Circles
        nodeSel
            .append('circle')
            .attr('r', (d) => getRadius(d.type))
            .attr('fill', (d) => getColor(d.type))
            .attr('fill-opacity', 0.9)
            .attr('stroke', '#fff')
            .attr('stroke-width', 1.5)
            .attr('stroke-opacity', 0.3);
        // Labels
        nodeSel
            .append('text')
            .text((d) => d.label)
            .attr('text-anchor', 'middle')
            .attr('dy', (d) => getRadius(d.type) + 14)
            .attr('fill', '#ccc')
            .attr('font-size', '11px')
            .attr('pointer-events', 'none')
            .style('user-select', 'none');
        // Tick
        simulation.on('tick', () => {
            linkSel
                .attr('x1', (d) => (d.source.x ?? 0))
                .attr('y1', (d) => (d.source.y ?? 0))
                .attr('x2', (d) => (d.target.x ?? 0))
                .attr('y2', (d) => (d.target.y ?? 0));
            nodeSel.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
        });
        // Cleanup
        return () => {
            simulation.stop();
        };
    }, [data, onNodeClick]);
    return (_jsx("div", { ref: containerRef, style: { width: '100%', height: '100%', position: 'relative' }, children: _jsx("svg", { ref: svgRef, style: { display: 'block', width: '100%', height: '100%' } }) }));
}
