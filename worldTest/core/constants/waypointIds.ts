/**
 * Scalable road waypoint id matching `mapRoutes.json` (`wp_1`, `wp_2`, ...).
 */
export type WaypointId = `wp_${number}`;

export function isWaypointId(value: string): value is WaypointId {
    return /^wp_\d+$/.test(value);
}
