import type { ButtonHeight } from '../../ui/buttons/Button';

export type ActionBarCellWidth = 'icon' | 'full' | 'half' | 'quarter' | 'fifth';

/** Design tokens each cell width renders with (80u = 320px canvas). */
export const CELL_WIDTH_TOKEN: Record<ActionBarCellWidth, string> = {
    icon: 'var(--bar-row)',
    full: 'var(--s80)',
    half: 'var(--s40)',
    quarter: 'var(--s20)',
    fifth: 'var(--s16)',
};

/**
 * The three size modes inside the fixed 48u (192px) ButtonPanel:
 *   - lg: 4 x 12u = 48u (8 grid slots)
 *   - md: 4 x 10u = 40u (+ 8u sm pager row when paginated = 48u; 8 grid slots)
 *   - sm: 6 x 8u  = 48u (12 grid slots)
 */
export const ACTION_BAR_MODES = {
    sm: { rows: 6, capacity: 12 },
    md: { rows: 4, capacity: 8 },
    lg: { rows: 4, capacity: 8 },
} as const;

export type ActionBarSize = keyof typeof ACTION_BAR_MODES;
export type ActionBarWidthKey = `${ActionBarSize}:${ActionBarCellWidth}`;

export type WidthPagerButtonPlan = {
    width: ActionBarCellWidth;
    height: ButtonHeight;
};

export type WidthPagePlan = {
    overflowThreshold: number;
    itemsPerPage: number;
    perRow: number;
    back: WidthPagerButtonPlan;
    next: WidthPagerButtonPlan;
};

/**
 * Case-by-case pagination plans for width-based cells, keyed by `${size}:${width}`.
 * Every plan stays strictly within the 48u (192px) footer height budget:
 *   - lg: 4 x 12u = 48u (paginated: 3 x 12u + 1 x 12u = 48u)
 *   - md: 4 x 10u = 40u (paginated: 4 x 10u + 1 x 8u  = 48u)
 *   - sm: 6 x 8u  = 48u (paginated: 5 x 8u  + 1 x 8u  = 48u)
 */
export const WIDTH_PAGE_PLANS: Record<ActionBarWidthKey, WidthPagePlan> = {
    'lg:icon': {
        overflowThreshold: 24,
        itemsPerPage: 18,
        perRow: 6,
        back: { width: 'half', height: 'lg' },
        next: { width: 'half', height: 'lg' },
    },
    'lg:full': {
        overflowThreshold: 4,
        itemsPerPage: 3,
        perRow: 1,
        back: { width: 'half', height: 'lg' },
        next: { width: 'half', height: 'lg' },
    },
    'lg:half': {
        overflowThreshold: 8,
        itemsPerPage: 6,
        perRow: 2,
        back: { width: 'half', height: 'lg' },
        next: { width: 'half', height: 'lg' },
    },
    'lg:quarter': {
        overflowThreshold: 16,
        itemsPerPage: 12,
        perRow: 4,
        back: { width: 'half', height: 'lg' },
        next: { width: 'half', height: 'lg' },
    },
    'lg:fifth': {
        overflowThreshold: 20,
        itemsPerPage: 15,
        perRow: 5,
        back: { width: 'half', height: 'lg' },
        next: { width: 'half', height: 'lg' },
    },
    'md:icon': {
        overflowThreshold: 32,
        itemsPerPage: 32,
        perRow: 8,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'md:full': {
        overflowThreshold: 4,
        itemsPerPage: 4,
        perRow: 1,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'md:half': {
        overflowThreshold: 8,
        itemsPerPage: 8,
        perRow: 2,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'md:quarter': {
        overflowThreshold: 16,
        itemsPerPage: 16,
        perRow: 4,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'md:fifth': {
        overflowThreshold: 20,
        itemsPerPage: 20,
        perRow: 5,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'sm:icon': {
        overflowThreshold: 60,
        itemsPerPage: 50,
        perRow: 10,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'sm:full': {
        overflowThreshold: 6,
        itemsPerPage: 5,
        perRow: 1,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'sm:half': {
        overflowThreshold: 12,
        itemsPerPage: 10,
        perRow: 2,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'sm:quarter': {
        overflowThreshold: 24,
        itemsPerPage: 20,
        perRow: 4,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
    'sm:fifth': {
        overflowThreshold: 30,
        itemsPerPage: 25,
        perRow: 5,
        back: { width: 'half', height: 'sm' },
        next: { width: 'half', height: 'sm' },
    },
};

/** Duration in milliseconds a disabled-cell hint stays visible. */
export const ACTION_BAR_HINT_MS = 2200;
