// ---------------------------------------------------------------------------
// Map route data: the waypoint/route shape shared by the Map Editor, the
// committed mapRoutes.json and the route graph. Waypoints are transit-only
// event anchors (the player never stays at one); routes are stored per
// direction and may share waypoints.
//
// Pure module: no imports, no DOM. The parser reports issues instead of
// throwing, so a bad export loses only the offending entries and the editor
// can show what was skipped.
// ---------------------------------------------------------------------------

export type MapWaypoint = {
    id: string;
    x: number;
    y: number;
};

export type MapRoute<PlaceId extends string = string> = {
    id: string;
    from: PlaceId;
    to: PlaceId;
    // Waypoint ids in visit order; shared by every route using them.
    via: string[];
};

export type RouteData<PlaceId extends string = string> = {
    points: MapWaypoint[];
    routes: MapRoute<PlaceId>[];
};

export type RouteDataIssue = {
    level: 'error' | 'warning';
    message: string;
};

export type ParsedRouteData<PlaceId extends string = string> = {
    data: RouteData<PlaceId>;
    issues: RouteDataIssue[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.length > 0;

/** The key that identifies a route by its places and ordered waypoints. */
function routeKey(route: { from: string; to: string; via: string[] }): string {
    return `${route.from}|${route.to}|${route.via.join('>')}`;
}

function readWaypoints(input: unknown, issues: RouteDataIssue[]): MapWaypoint[] {
    if (!Array.isArray(input)) {
        issues.push({ level: 'error', message: 'The route data has no points array.' });
        return [];
    }

    const points: MapWaypoint[] = [];
    const seen = new Set<string>();
    input.forEach((entry, index) => {
        if (!isRecord(entry)) {
            issues.push({ level: 'error', message: `Point #${index}: not an object.` });
            return;
        }
        const { id, x, y } = entry;
        if (!isNonEmptyString(id)) {
            issues.push({ level: 'error', message: `Point #${index}: missing id.` });
            return;
        }
        if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
            issues.push({ level: 'error', message: `Point '${id}': x and y must be finite numbers.` });
            return;
        }
        if (seen.has(id)) {
            issues.push({ level: 'error', message: `Point '${id}' appears twice; the first one is kept.` });
            return;
        }
        seen.add(id);
        points.push({ id, x, y });
    });
    return points;
}

function readRoutes<PlaceId extends string>(
    input: unknown,
    pointIds: Set<string>,
    isPlaceId: (value: unknown) => value is PlaceId,
    issues: RouteDataIssue[],
): MapRoute<PlaceId>[] {
    if (!Array.isArray(input)) {
        issues.push({ level: 'error', message: 'The route data has no routes array.' });
        return [];
    }

    const routes: MapRoute<PlaceId>[] = [];
    const seenIds = new Set<string>();
    const seenKeys = new Set<string>();
    input.forEach((entry, index) => {
        if (!isRecord(entry)) {
            issues.push({ level: 'error', message: `Route #${index}: not an object.` });
            return;
        }
        const { id, from, to, via } = entry;
        if (!isNonEmptyString(id)) {
            issues.push({ level: 'error', message: `Route #${index}: missing id.` });
            return;
        }
        if (seenIds.has(id)) {
            issues.push({ level: 'error', message: `Route '${id}' appears twice; the first one is kept.` });
            return;
        }
        if (!isPlaceId(from) || !isPlaceId(to)) {
            issues.push({ level: 'error', message: `Route '${id}': unknown place endpoint '${String(from)}' -> '${String(to)}'.` });
            return;
        }
        if (from === to) {
            issues.push({ level: 'error', message: `Route '${id}': the origin and destination places are the same.` });
            return;
        }
        if (!Array.isArray(via) || !via.every(isNonEmptyString)) {
            issues.push({ level: 'error', message: `Route '${id}': via must be an array of waypoint ids.` });
            return;
        }
        const uniqueVia = [...new Set(via)];
        if (uniqueVia.length !== via.length) {
            issues.push({ level: 'error', message: `Route '${id}': a waypoint appears twice in via.` });
            return;
        }
        const unknown = via.filter((waypointId) => !pointIds.has(waypointId));
        if (unknown.length > 0) {
            issues.push({ level: 'error', message: `Route '${id}': unknown waypoint(s) ${unknown.join(', ')}.` });
            return;
        }
        const key = routeKey({ from, to, via });
        if (seenKeys.has(key)) {
            issues.push({ level: 'error', message: `Route '${id}' repeats an existing route.` });
            return;
        }
        seenIds.add(id);
        seenKeys.add(key);
        routes.push({ id, from, to, via: [...via] });
    });

    // The editor stores both directions, so a lone direction means a
    // partial export. It still loads; the warning points at the gap.
    for (const route of routes) {
        const reverse = routeKey({ from: route.to, to: route.from, via: [...route.via].reverse() });
        if (!seenKeys.has(reverse)) {
            issues.push({ level: 'warning', message: `Route '${route.id}' has no reverse route.` });
        }
    }

    // A waypoint nobody routes through is dead data worth cleaning up.
    const usedPoints = new Set<string>();
    for (const route of routes) {
        for (const waypointId of route.via) usedPoints.add(waypointId);
    }
    for (const waypointId of pointIds) {
        if (!usedPoints.has(waypointId)) {
            issues.push({ level: 'warning', message: `Waypoint '${waypointId}' is not used by any route.` });
        }
    }

    return routes;
}

/**
 * Reads an editor export (or the committed mapRoutes.json) into typed route
 * data. Unknown or malformed entries are dropped and reported as issues; the
 * returned data is always safe to feed to the route graph.
 */
export function parseRouteData<PlaceId extends string>(
    input: unknown,
    isPlaceId: (value: unknown) => value is PlaceId,
): ParsedRouteData<PlaceId> {
    const issues: RouteDataIssue[] = [];
    if (!isRecord(input)) {
        issues.push({ level: 'error', message: 'The route data must be an object with points and routes.' });
        return { data: { points: [], routes: [] }, issues };
    }
    // The map header is presentation-only (it comes with the export).
    const points = readWaypoints(input.points, issues);
    const routes = readRoutes(input.routes, new Set(points.map((point) => point.id)), isPlaceId, issues);
    return { data: { points, routes }, issues };
}

/** Whether two datasets are the same committed content (order-sensitive). */
export function sameRouteData(left: RouteData, right: RouteData): boolean {
    return JSON.stringify(left) === JSON.stringify(right);
}
