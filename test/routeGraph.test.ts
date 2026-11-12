import { parseRouteData, sameRouteData } from '../worldTest/web/src/components/WorldMap/routeData';
import type { RouteData } from '../worldTest/web/src/components/WorldMap/routeData';
import {
    buildRouteGraph,
    findRoute,
    polylineLength,
    routeLength,
    routeLengthOf,
    routePolyline,
} from '../worldTest/web/src/components/WorldMap/routeGraph';

type Place = 'camp' | 'farm' | 'hay_field' | 'market';

const PLACE_IDS: readonly Place[] = ['camp', 'farm', 'hay_field', 'market'];

const isPlace = (value: unknown): value is Place =>
    typeof value === 'string' && PLACE_IDS.some((placeId) => placeId === value);

const PLACES: { placeId: Place; x: number; y: number }[] = [
    { placeId: 'camp', x: 0, y: 0 },
    { placeId: 'farm', x: 100, y: 0 },
    { placeId: 'hay_field', x: 100, y: 100 },
    { placeId: 'market', x: 0, y: 100 },
];

/**
 * Two camp↔farm routes (the direct one is shorter), a farm↔hay_field leg and
 * every waypoint used, so a clean parse reports no issues.
 */
function fixture(): RouteData<Place> {
    return {
        points: [
            { id: 'wp_direct_1', x: 25, y: 0 },
            { id: 'wp_direct_2', x: 50, y: 0 },
            { id: 'wp_direct_3', x: 75, y: 0 },
            { id: 'wp_share', x: 50, y: 50 },
            { id: 'wp_bend', x: 100, y: 50 },
        ],
        routes: [
            // The long route is listed first so shortest-path cannot be order.
            { id: 'camp_farm_long', from: 'camp', to: 'farm', via: ['wp_share', 'wp_bend'] },
            { id: 'camp_farm_long_rev', from: 'farm', to: 'camp', via: ['wp_bend', 'wp_share'] },
            { id: 'camp_farm_direct', from: 'camp', to: 'farm', via: ['wp_direct_1', 'wp_direct_2', 'wp_direct_3'] },
            { id: 'camp_farm_direct_rev', from: 'farm', to: 'camp', via: ['wp_direct_3', 'wp_direct_2', 'wp_direct_1'] },
            { id: 'farm_hay', from: 'farm', to: 'hay_field', via: ['wp_bend'] },
            { id: 'farm_hay_rev', from: 'hay_field', to: 'farm', via: ['wp_bend'] },
        ],
    };
}

function graphOf(data: RouteData<Place>) {
    return buildRouteGraph(PLACES, data);
}

describe('map route data parsing', () => {
    it('reads a clean export without issues', () => {
        const parsed = parseRouteData<Place>(fixture(), isPlace);
        expect(parsed.issues).toEqual([]);
        expect(parsed.data.points).toHaveLength(5);
        expect(parsed.data.routes).toHaveLength(6);
        expect(parsed.data.routes[0]!.from).toBe('camp');
    });

    it('drops routes with unknown endpoints or waypoints', () => {
        const parsed = parseRouteData<Place>({
            points: [{ id: 'wp_1', x: 1, y: 2 }],
            routes: [
                { id: 'bad_place', from: 'atlantis', to: 'farm', via: [] },
                { id: 'bad_via', from: 'camp', to: 'farm', via: ['wp_missing'] },
                { id: 'good', from: 'camp', to: 'farm', via: ['wp_1'] },
            ],
        }, isPlace);
        expect(parsed.data.routes.map((route) => route.id)).toEqual(['good']);
        expect(parsed.issues.filter((issue) => issue.level === 'error')).toHaveLength(2);
    });

    it('warns when a route has no reverse and when a waypoint is unused', () => {
        const parsed = parseRouteData<Place>({
            points: [
                { id: 'wp_used', x: 1, y: 2 },
                { id: 'wp_lonely', x: 3, y: 4 },
            ],
            routes: [{ id: 'one_way', from: 'camp', to: 'farm', via: ['wp_used'] }],
        }, isPlace);
        const warnings = parsed.issues.filter((issue) => issue.level === 'warning').map((issue) => issue.message);
        expect(warnings).toContain("Route 'one_way' has no reverse route.");
        expect(warnings).toContain("Waypoint 'wp_lonely' is not used by any route.");
        expect(parsed.data.routes).toHaveLength(1);
    });

    it('rejects malformed entries but keeps the rest', () => {
        const parsed = parseRouteData<Place>({
            points: [
                { id: 'wp_1', x: 1, y: 2 },
                { id: 'wp_1', x: 9, y: 9 },
                { id: 'wp_bad', x: 'nope', y: 2 },
                { id: '', x: 1, y: 1 },
            ],
            routes: [
                { id: 'same_place', from: 'camp', to: 'camp', via: [] },
                { id: 'dup_via', from: 'camp', to: 'farm', via: ['wp_1', 'wp_1'] },
                { id: 'ok', from: 'camp', to: 'farm', via: ['wp_1'] },
                { id: 'ok', from: 'farm', to: 'camp', via: ['wp_1'] },
            ],
        }, isPlace);
        expect(parsed.data.points).toEqual([{ id: 'wp_1', x: 1, y: 2 }]);
        expect(parsed.data.routes.map((route) => route.id)).toEqual(['ok']);
        const errors = parsed.issues.filter((issue) => issue.level === 'error').map((issue) => issue.message);
        expect(errors).toHaveLength(6);
    });

    it('returns empty data for a non-object export', () => {
        const parsed = parseRouteData<Place>(null, isPlace);
        expect(parsed.data).toEqual({ points: [], routes: [] });
        expect(parsed.issues[0]?.level).toBe('error');

        const missingArrays = parseRouteData<Place>({ points: [] }, isPlace);
        expect(missingArrays.issues.some((issue) => issue.message.includes('routes array'))).toBe(true);
    });

    it('compares datasets for the editor draft', () => {
        const data = fixture();
        expect(sameRouteData(data, fixture())).toBe(true);
        expect(sameRouteData(data, { ...data, points: data.points.slice(1) })).toBe(false);
    });
});

describe('route graph', () => {
    it('builds nodes for places and waypoints', () => {
        const graph = graphOf(fixture());
        expect([...graph.nodes.values()].filter((node) => node.kind === 'place')).toHaveLength(4);
        expect([...graph.nodes.values()].filter((node) => node.kind === 'waypoint')).toHaveLength(5);
        expect(graph.routeEdges.size).toBe(6);
    });

    it('measures a polyline and a single route', () => {
        expect(polylineLength([])).toBe(0);
        expect(polylineLength([{ x: 0, y: 0 }])).toBe(0);
        expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 0 }])).toBe(9);

        const graph = graphOf(fixture());
        expect(routePolyline(graph, 'camp_farm_direct')?.[0]).toEqual({ x: 0, y: 0 });
        expect(routeLengthOf(graph, 'camp_farm_direct')).toBeCloseTo(100);
        expect(routeLengthOf(graph, 'camp_farm_long')).toBeCloseTo(Math.hypot(50, 50) + 50 + 50);
    });

    it('picks the shortest route and reports the waypoints it passes', () => {
        const path = findRoute(graphOf(fixture()), 'camp', 'farm');
        expect(path).toBeDefined();
        expect(path!.routeIds).toEqual(['camp_farm_direct']);
        expect(path!.waypointIds).toEqual(['wp_direct_1', 'wp_direct_2', 'wp_direct_3']);
        expect(path!.placeIds).toEqual(['camp', 'farm']);
        expect(path!.points).toHaveLength(5);
        expect(path!.length).toBeCloseTo(100);
    });

    it('uses the reverse route when travelling back', () => {
        const path = findRoute(graphOf(fixture()), 'farm', 'camp');
        expect(path!.routeIds).toEqual(['camp_farm_direct_rev']);
        expect(path!.waypointIds).toEqual(['wp_direct_3', 'wp_direct_2', 'wp_direct_1']);
        expect(path!.points[0]).toEqual({ x: 100, y: 0 });
        expect(path!.points[path!.points.length - 1]).toEqual({ x: 0, y: 0 });
    });

    it('routes through an intermediate place on a multi-leg journey', () => {
        const path = findRoute(graphOf(fixture()), 'camp', 'hay_field');
        expect(path!.routeIds).toEqual(['camp_farm_direct', 'farm_hay']);
        expect(path!.placeIds).toEqual(['camp', 'farm', 'hay_field']);
        expect(path!.waypointIds).toEqual(['wp_direct_1', 'wp_direct_2', 'wp_direct_3', 'wp_bend']);
        expect(path!.length).toBeCloseTo(200);
        expect(path!.points).toHaveLength(7);
    });

    it('returns undefined when no route connects the places', () => {
        const graph = graphOf(fixture());
        expect(findRoute(graph, 'market', 'camp')).toBeUndefined();
        expect(routeLength(graph, 'camp', 'market')).toBeUndefined();
        expect(findRoute(graph, 'camp', 'atlantis' as Place)).toBeUndefined();
    });

    it('returns a zero-length path for the same place', () => {
        const path = findRoute(graphOf(fixture()), 'camp', 'camp');
        expect(path).toEqual({
            points: [{ x: 0, y: 0 }],
            nodeKeys: ['place:camp'],
            placeIds: ['camp'],
            waypointIds: [],
            routeIds: [],
            length: 0,
        });
    });

    it('skips routes whose geometry is missing from the data', () => {
        const data = fixture();
        data.routes.push({ id: 'broken', from: 'camp', to: 'market', via: ['wp_nowhere'] });
        const graph = graphOf(data);
        expect(graph.routeEdges.has('broken')).toBe(false);
        expect(findRoute(graph, 'camp', 'market')).toBeUndefined();
    });
});
