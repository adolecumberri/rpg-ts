import { PLACES_BY_ID } from '@core';
import type { SaveData } from '@core';
import { SAVE_BACKUP_SUFFIX, SAVE_KEY_PREFIX, SAVE_SLOTS } from '../../constants/save';
import type { SaveSlotId } from '../../constants/save';
import { isPlaceId } from '../../utils/places';

export type SaveRead =
    | { ok: true; data: SaveData; savedAt?: string }
    | { ok: false; reason: string };

export type SaveWriteResult =
    | { ok: true; message: string }
    | { ok: false; reason: string };

export type SaveSlotSummary = {
    id: SaveSlotId;
    label: string;
    empty: boolean;
    placeName?: string;
    day?: number;
    gold?: number;
    partyCount?: number;
    savedAt?: string;
    corruptReason?: string;
};

type StoredSaveEnvelope = {
    savedAt: string;
    data: SaveData;
};

function storageKey(slotId: SaveSlotId): string {
    return `${SAVE_KEY_PREFIX}:${slotId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function validateSaveData(candidate: unknown): SaveRead {
    if (!isRecord(candidate)) return { ok: false, reason: 'Save is not an object.' };
    if (typeof candidate.version !== 'number') return { ok: false, reason: 'Save has no version.' };
    if (typeof candidate.currentPlaceId !== 'string') return { ok: false, reason: 'Save has no current place.' };
    if (!Array.isArray(candidate.team)) return { ok: false, reason: 'Save has no team.' };
    if (candidate.roster !== undefined && !Array.isArray(candidate.roster)) {
        return { ok: false, reason: 'Save roster is malformed.' };
    }
    if (!Array.isArray(candidate.inventory)) return { ok: false, reason: 'Save has no inventory.' };
    if (!Array.isArray(candidate.npcs)) return { ok: false, reason: 'Save has no npcs.' };
    return { ok: true, data: candidate as SaveData };
}

/** Validates stored JSON (supports both enveloped and raw SaveData payloads). */
export function parseSave(raw: string): SaveRead {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        return { ok: false, reason: `Invalid JSON (${String(error)}).` };
    }
    if (isRecord(parsed) && 'data' in parsed && typeof parsed.savedAt === 'string') {
        const inner = validateSaveData(parsed.data);
        return inner.ok ? { ...inner, savedAt: parsed.savedAt } : inner;
    }
    return validateSaveData(parsed);
}

/** Reads and validates one save slot from localStorage; never throws. */
export function readSaveSlot(slotId: SaveSlotId): SaveRead {
    let raw: string | null;
    try {
        raw = window.localStorage.getItem(storageKey(slotId));
    } catch (error) {
        return { ok: false, reason: `Storage unavailable (${String(error)}).` };
    }
    if (!raw) return { ok: false, reason: 'No save found in this slot.' };
    return parseSave(raw);
}

/** Saves a snapshot into the slot, keeping a backup copy of any prior save. */
export function writeSaveSlot(slotId: SaveSlotId, data: SaveData): SaveWriteResult {
    const key = storageKey(slotId);
    const envelope: StoredSaveEnvelope = {
        savedAt: new Date().toISOString(),
        data,
    };
    try {
        const previous = window.localStorage.getItem(key);
        if (previous) {
            window.localStorage.setItem(`${key}${SAVE_BACKUP_SUFFIX}`, previous);
        }
        window.localStorage.setItem(key, JSON.stringify(envelope));
        return { ok: true, message: 'Game saved.' };
    } catch (error) {
        return { ok: false, reason: `Could not write save (${String(error)}).` };
    }
}

/** Clears one save slot from localStorage. */
export function deleteSaveSlot(slotId: SaveSlotId): boolean {
    try {
        window.localStorage.removeItem(storageKey(slotId));
        return true;
    } catch {
        return false;
    }
}

/** Summarizes every configured save slot for the Settings screen. */
export function listSaveSlots(): SaveSlotSummary[] {
    return SAVE_SLOTS.map((slot) => {
        let raw: string | null = null;
        try {
            raw = window.localStorage.getItem(storageKey(slot.id));
        } catch {
            return { id: slot.id, label: slot.label, empty: true, corruptReason: 'Storage unavailable.' };
        }
        if (!raw) {
            return { id: slot.id, label: slot.label, empty: true };
        }
        const parsed = parseSave(raw);
        if (!parsed.ok) {
            return { id: slot.id, label: slot.label, empty: false, corruptReason: parsed.reason };
        }
        const { data, savedAt } = parsed;
        const placeName = isPlaceId(data.currentPlaceId) ?
            PLACES_BY_ID[data.currentPlaceId].name :
            data.currentPlaceId;
        return {
            id: slot.id,
            label: slot.label,
            empty: false,
            placeName,
            day: data.calendarDay ?? 0,
            gold: data.gold ?? 0,
            partyCount: data.team.length,
            savedAt,
        };
    });
}
