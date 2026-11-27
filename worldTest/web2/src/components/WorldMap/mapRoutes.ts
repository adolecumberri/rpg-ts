import routesJson from './mapRoutes.json';
import { isMapPlaceId } from './mapPlaces';
import type { MapPlaceId } from './mapPlaces';
import { parseRouteData } from './routeData';

/**
 * The committed map routes. This is the JSON the Map Editor downloads, saved
 * next to this module as the source of truth; the editor keeps a browser draft
 * while you work and its Data modal can load this file back.
 *
 * The shape is the editor export ({ map, points, routes }); the parser reads
 * the waypoint/route arrays and reports anything malformed.
 */
const parsed = parseRouteData<MapPlaceId>(routesJson, isMapPlaceId);

export const COMMITTED_ROUTE_DATA = parsed.data;
export const COMMITTED_ROUTE_ISSUES = parsed.issues;
