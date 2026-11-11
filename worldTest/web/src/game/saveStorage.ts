import type { SaveData } from '@core';

export const SAVE_KEY = 'rpg-ts-save-v1';
export const SAVE_BACKUP_KEY = `${SAVE_KEY}.bak`;

export type SaveRead =
    | { ok: true; data: SaveData }
    | { ok: false; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

/**
 * Validates the stored payload before it reaches WorldSession.fromSave.
 * The shape check is intentionally structural (version, place, team and
 * the main arrays): the world loader fills optional fields.
 */
export function parseSave(raw: string): SaveRead {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        return { ok: false, reason: `The save is not valid JSON (${String(error)}).` };
    }
    if (!isRecord(parsed)) return { ok: false, reason: 'The save is not an object.' };
    if (typeof parsed.version !== 'number') return { ok: false, reason: 'The save has no version.' };
    if (typeof parsed.currentPlaceId !== 'string') return { ok: false, reason: 'The save has no current place.' };
    if (!Array.isArray(parsed.team)) return { ok: false, reason: 'The save has no team.' };
    if (parsed.roster !== undefined && !Array.isArray(parsed.roster)) {
        return { ok: false, reason: 'The save roster is malformed.' };
    }
    if (!Array.isArray(parsed.inventory)) return { ok: false, reason: 'The save has no inventory.' };
    if (!Array.isArray(parsed.npcs)) return { ok: false, reason: 'The save has no npcs.' };
    return { ok: true, data: parsed as SaveData };
}

/** Reads and validates the stored save; never throws. */
export function readSave(): SaveRead {
    let raw: string | null;
    try {
        raw = window.localStorage.getItem(SAVE_KEY);
    } catch (error) {
        return { ok: false, reason: `Storage is unavailable (${String(error)}).` };
    }
    if (!raw) return { ok: false, reason: 'No save found.' };
    return parseSave(raw);
}

/** Copies the raw save aside, so a failed load never destroys it. */
export function backupSave(): void {
    try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (raw) window.localStorage.setItem(SAVE_BACKUP_KEY, raw);
    } catch {
        // Storage unavailable: nothing to back up.
    }
}
