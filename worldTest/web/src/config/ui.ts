import { DEFAULT_UI_HEIGHT, DEFAULT_UI_WIDTH } from '../constants/ui';

function parsePositiveEnvNumber(raw: string | undefined, fallback: number): number {
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Logical canvas size, defaulting to the 320x640 design grid. */
export const UI_CANVAS = {
    width: parsePositiveEnvNumber(import.meta.env.VITE_UI_WIDTH, DEFAULT_UI_WIDTH),
    height: parsePositiveEnvNumber(import.meta.env.VITE_UI_HEIGHT, DEFAULT_UI_HEIGHT),
} as const;
