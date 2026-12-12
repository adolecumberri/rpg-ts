import routesJson from './mapRoutes.json';
import { isMapPlaceId, MAP_PLACES } from './mapPlaces';
import type { MapPlaceId } from './mapPlaces';
import { parseRouteData } from './routeData';
import type { MapWaypoint } from './routeData';
import { buildRouteGraph } from './routeGraph';

/**
 * The committed hand-authored map routes and waypoints (recovered from web2's
 * Map Editor export `mapRoutes.json`). Endpoints anchor on each place's map
 * circle marker when present so polylines connect cleanly to the road art.
 */
const parsed = parseRouteData<MapPlaceId>(routesJson, isMapPlaceId);

export const COMMITTED_ROUTE_DATA = parsed.data;
export const COMMITTED_ROUTE_ISSUES = parsed.issues;

export const COMMITTED_WAYPOINT_BY_ID: ReadonlyMap<string, MapWaypoint> = new Map(
    COMMITTED_ROUTE_DATA.points.map((point) => [point.id, point]),
);

const ANCHORED_PLACES = MAP_PLACES.map((place) => ({
    placeId: place.placeId,
    x: place.marker?.x ?? place.x,
    y: place.marker?.y ?? place.y,
}));

export const COMMITTED_ROUTE_GRAPH = buildRouteGraph(ANCHORED_PLACES, COMMITTED_ROUTE_DATA);
