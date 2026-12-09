/** Native logical resolution of the map art (all map coords live here). */
export const MAP_WIDTH = 1696;
export const MAP_HEIGHT = 2032;

/** Max |dr|+|dg|+|db| color tolerance when matching lossy WebP mask pixels. */
export const MAX_MASK_COLOR_DISTANCE = 45;

/** Zoom ladder from whole-world view (0.2) to close-up (6.0). */
export const MAP_ZOOM_LEVELS = [
    0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8,
    1, 1.2, 1.4, 1.6, 1.8,
    2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6,
] as const;

export const MAP_MIN_ZOOM = MAP_ZOOM_LEVELS[0];
export const MAP_MAX_ZOOM = MAP_ZOOM_LEVELS[MAP_ZOOM_LEVELS.length - 1];
export const MAP_DEFAULT_ZOOM = 1;

/** Gesture thresholds. */
export const MAP_DRAG_THRESHOLD = 4;
export const MAP_WHEEL_STEP = 120;

/** Asymmetric band hysteresis thresholds (prevents zoom-boundary flicker). */
export const DETAILS_LEAVE_ZOOM = 0.7;
export const DETAILS_ENTER_ZOOM = 0.8;

/** Crossfade & fit tuning. */
export const BAND_FADE_MS = 450;
export const HOVER_FADE_MS = 200;
export const REGION_FIT_MARGIN = 0.9;
export const COPY_COORDS_FEEDBACK_MS = 1200;

/** Canvas pixel tint RGB values (canvas 2D requires raw RGB triplets). */
export const SELECT_RGB: readonly [number, number, number] = [245, 185, 66];
export const PLACE_SELECT_RGB: readonly [number, number, number] = [247, 183, 80];
export const HOVER_RGB: readonly [number, number, number] = [0, 0, 0];

export const ROUTE_LINE_WIDTH = 6;
export const ROUTE_LINE_DASH = '12 10';
