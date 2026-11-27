// ---------------------------------------------------------------------------
// The route graph: places and transit waypoints as nodes, the authored routes
// as directed edges along their polylines. Pure geometry — the map owns the
// pixel positions, this module only walks the graph.
//
// `findRoute` answers the journey question ("how do I get from this place to
// that place through these waypoints, and what do I pass on the way?"), which
// is what the travel animation and the Escolta mission triggers will consume.
// ---------------------------------------------------------------------------

import type { RouteData } from './routeData';

export type RoutePoint = {
    x: number;
    y: number;
};

export type RouteGraphNode<PlaceId extends string = string> =
    | { kind: 'place'; key: string; placeId: PlaceId; x: number; y: number }
    | { kind: 'waypoint'; key: string; waypointId: string; x: number; y: number };

export type RouteGraphEdge = {
    routeId: string;
    // Node keys of the two endpoints.
    from: string;
    to: string;
    // The polyline: origin place, its waypoints, destination place.
    points: RoutePoint[];
    // The waypoint ids the edge passes, in visit order.
    waypointIds: string[];
    length: number;
};

export type RouteGraph<PlaceId extends string = string> = {
    nodes: Map<string, RouteGraphNode<PlaceId>>;
    // Directed edges per source node; the data stores each direction.
    edges: Map<string, RouteGraphEdge[]>;
    // The same edges keyed by route id, for drawing one route.
    routeEdges: Map<string, RouteGraphEdge>;
};

export type RoutePath<PlaceId extends string = string> = {
    // The full polyline of the journey.
    points: RoutePoint[];
    // Node keys visited, in order (start and end included).
    nodeKeys: string[];
    // Every place the path touches, in order; the endpoints are included.
    placeIds: PlaceId[];
    // Every waypoint the journey passes, in visit order.
    waypointIds: string[];
    routeIds: string[];
    length: number;
};

/** A place is a node; prefixing keeps place and waypoint ids apart. */
export function placeNodeKey(placeId: string): string {
    return `place:${placeId}`;
}

/** A waypoint is a node; prefixing keeps place and waypoint ids apart. */
export function waypointNodeKey(waypointId: string): string {
    return `waypoint:${waypointId}`;
}

/** Sum of the segment lengths of a polyline. */
export function polylineLength(points: readonly RoutePoint[]): number {
    let total = 0;
    for (let index = 1; index < points.length; index++) {
        total += Math.hypot(points[index]!.x - points[index - 1]!.x, points[index]!.y - points[index - 1]!.y);
    }
    return total;
}

const nodePoint = (node: RouteGraphNode<string>): RoutePoint => ({ x: node.x, y: node.y });

/**
 * Builds the graph from the map places and the authored route data. Routes
 * whose endpoints or waypoints are missing are skipped (the parser already
 * reports them), so the graph always matches the drawable data.
 */
export function buildRouteGraph<PlaceId extends string>(
    places: readonly { placeId: PlaceId; x: number; y: number }[],
    data: RouteData<PlaceId>,
): RouteGraph<PlaceId> {
    const nodes = new Map<string, RouteGraphNode<PlaceId>>();
    for (const place of places) {
        const key = placeNodeKey(place.placeId);
        nodes.set(key, { kind: 'place', key, placeId: place.placeId, x: place.x, y: place.y });
    }
    for (const point of data.points) {
        const key = waypointNodeKey(point.id);
        nodes.set(key, { kind: 'waypoint', key, waypointId: point.id, x: point.x, y: point.y });
    }

    const edges = new Map<string, RouteGraphEdge[]>();
    const routeEdges = new Map<string, RouteGraphEdge>();
    for (const route of data.routes) {
        const from = nodes.get(placeNodeKey(route.from));
        const to = nodes.get(placeNodeKey(route.to));
        if (!from || !to) continue;

        const waypointNodes: RouteGraphNode<PlaceId>[] = [];
        let complete = true;
        for (const waypointId of route.via) {
            const node = nodes.get(waypointNodeKey(waypointId));
            if (!node || node.kind !== 'waypoint') {
                complete = false;
                break;
            }
            waypointNodes.push(node);
        }
        if (!complete) continue;

        const points = [nodePoint(from), ...waypointNodes.map(nodePoint), nodePoint(to)];
        const edge: RouteGraphEdge = {
            routeId: route.id,
            from: from.key,
            to: to.key,
            points,
            waypointIds: [...route.via],
            length: polylineLength(points),
        };
        const outgoing = edges.get(edge.from);
        if (outgoing) outgoing.push(edge);
        else edges.set(edge.from, [edge]);
        routeEdges.set(edge.routeId, edge);
    }

    return { nodes, edges, routeEdges };
}

/** The polyline of one authored route (either direction), for drawing. */
export function routePolyline(graph: RouteGraph, routeId: string): RoutePoint[] | undefined {
    return graph.routeEdges.get(routeId)?.points;
}

/** The pixel length of one authored route, for the editor's route list. */
export function routeLengthOf(graph: RouteGraph, routeId: string): number | undefined {
    return graph.routeEdges.get(routeId)?.length;
}

/**
 * The shortest journey from one place to another, walking the authored
 * routes. Returns undefined when no route connects the two places.
 */
export function findRoute<PlaceId extends string>(
    graph: RouteGraph<PlaceId>,
    from: PlaceId,
    to: PlaceId,
): RoutePath<PlaceId> | undefined {
    const start = placeNodeKey(from);
    const end = placeNodeKey(to);
    const startNode = graph.nodes.get(start);
    const endNode = graph.nodes.get(end);
    if (!startNode || !endNode) return undefined;

    if (start === end) {
        return {
            points: [nodePoint(startNode)],
            nodeKeys: [start],
            placeIds: [from],
            waypointIds: [],
            routeIds: [],
            length: 0,
        };
    }

    // Dijkstra over a small graph: pick the nearest unvisited node each round.
    const distances = new Map<string, number>([[start, 0]]);
    const previous = new Map<string, { node: string; edge: RouteGraphEdge }>();
    const visited = new Set<string>();

    for (;;) {
        let current: string | undefined;
        let currentDistance = Infinity;
        for (const [node, distance] of distances) {
            if (!visited.has(node) && distance < currentDistance) {
                current = node;
                currentDistance = distance;
            }
        }
        if (!current || current === end) break;
        visited.add(current);

        for (const edge of graph.edges.get(current) ?? []) {
            if (visited.has(edge.to)) continue;
            const candidate = currentDistance + edge.length;
            if (candidate < (distances.get(edge.to) ?? Infinity)) {
                distances.set(edge.to, candidate);
                previous.set(edge.to, { node: current, edge });
            }
        }
    }

    if (!distances.has(end)) return undefined;

    const steps: RouteGraphEdge[] = [];
    let cursor = end;
    while (cursor !== start) {
        const step = previous.get(cursor);
        if (!step) return undefined;
        steps.unshift(step.edge);
        cursor = step.node;
    }

    const points: RoutePoint[] = [];
    for (const step of steps) {
        for (const point of step.points) {
            const last = points[points.length - 1];
            if (!last || last.x !== point.x || last.y !== point.y) points.push(point);
        }
    }

    const nodeKeys = [start, ...steps.map((step) => step.to)];
    const placeIds: PlaceId[] = [];
    for (const key of nodeKeys) {
        const node = graph.nodes.get(key);
        if (node?.kind === 'place') placeIds.push(node.placeId);
    }

    const waypointIds: string[] = [];
    for (const step of steps) {
        for (const waypointId of step.waypointIds) waypointIds.push(waypointId);
    }

    return {
        points,
        nodeKeys,
        placeIds,
        waypointIds,
        routeIds: steps.map((step) => step.routeId),
        length: distances.get(end) ?? 0,
    };
}

/** The shortest-route length between two places, or undefined. */
export function routeLength<PlaceId extends string>(
    graph: RouteGraph<PlaceId>,
    from: PlaceId,
    to: PlaceId,
): number | undefined {
    return findRoute(graph, from, to)?.length;
}
