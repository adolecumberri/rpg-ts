import type { Character } from '@rpg';
import type { RowPosition } from '@core';
import { COMBAT_ARENA_GEOMETRY, COMBAT_FORMATIONS } from '../../constants/combat';
import type { Formation } from '../../constants/combat';

const ROW_INDEX: Readonly<Record<RowPosition, number>> = {
    front: 0,
    center: 1,
    back: 2,
};

export type FormationSlot = {
    row: number;
    lane: number;
};

export type FormationSide = 'ally' | 'enemy';

/** One placed fighter in arena design pixels (feet anchor). */
export type FormationPlacement = {
    x: number;
    y: number;
    row: number;
    lane: number;
};

export type GroundBand = {
    top: number;
    bottom: number;
};

export const DEFAULT_GROUND_BAND: GroundBand = {
    top: COMBAT_ARENA_GEOMETRY.groundTop,
    bottom: COMBAT_ARENA_GEOMETRY.groundBottom,
};

export function formationFor(count: number): Formation | undefined {
    return COMBAT_FORMATIONS[count];
}

export function spriteBoxFor(_count: number): number {
    return COMBAT_ARENA_GEOMETRY.spriteBox;
}

export function lanePitchFor(count: number): number {
    const formation = formationFor(count);
    if (!formation) return 0;
    const maxLanes = Math.max(...formation);
    if (maxLanes <= 1) return 0;
    const available = COMBAT_ARENA_GEOMETRY.groundBottom -
        COMBAT_ARENA_GEOMETRY.groundTop -
        COMBAT_ARENA_GEOMETRY.spriteBox;
    const pitch = available / (maxLanes - 1);
    return Math.max(COMBAT_ARENA_GEOMETRY.laneMinPitch, pitch);
}

export function formationSlotsFor(count: number): FormationSlot[] | undefined {
    const formation = formationFor(count);
    if (!formation) return undefined;
    const slots: FormationSlot[] = [];
    formation.forEach((units, row) => {
        for (let index = 0; index < units; index++) {
            slots.push({
                row,
                lane: index - (units - 1) / 2,
            });
        }
    });
    return slots;
}

/** Computes mirrored feet positions for a side within the measured ground band. */
export function layoutFormation(
    count: number,
    side: FormationSide,
    band: GroundBand = DEFAULT_GROUND_BAND,
): FormationPlacement[] | undefined {
    const slots = formationSlotsFor(count);
    if (!slots) return undefined;
    const pitch = lanePitchFor(count);
    const sideSign = side === 'ally' ? 1 : -1;
    const groundCenter = (COMBAT_ARENA_GEOMETRY.groundTop + COMBAT_ARENA_GEOMETRY.groundBottom) / 2;
    const sourceSpan = COMBAT_ARENA_GEOMETRY.groundBottom - COMBAT_ARENA_GEOMETRY.groundTop;
    const targetSpan = Math.max(1, band.bottom - band.top);
    return slots.map((slot) => {
        const rawY = groundCenter + slot.lane * pitch;
        const fraction = (rawY - COMBAT_ARENA_GEOMETRY.groundTop) / sourceSpan;
        const y = band.top + fraction * targetSpan;
        return {
            x: COMBAT_ARENA_GEOMETRY.centerX -
                sideSign * (COMBAT_ARENA_GEOMETRY.centerGap + slot.row * COMBAT_ARENA_GEOMETRY.rowGap),
            y: Math.min(
                band.bottom - COMBAT_ARENA_GEOMETRY.floorMargin,
                Math.max(band.top + COMBAT_ARENA_GEOMETRY.floorMargin, y),
            ),
            row: slot.row,
            lane: slot.lane,
        };
    });
}

/**
 * Places each character in its explicit formation row (`front` = 0,
 * `center` = 1, `back` = 2), evenly distributing 1..6 units along the row's
 * vertical lane band so tactical positioning is directly legible on the arena.
 */
export function layoutByPosition(
    characters: readonly Character[],
    side: FormationSide,
    band: GroundBand = DEFAULT_GROUND_BAND,
): FormationPlacement[] {
    const sideSign = side === 'ally' ? 1 : -1;
    const buckets: Record<RowPosition, number[]> = {
        front: [],
        center: [],
        back: [],
    };
    characters.forEach((character, index) => {
        const raw = character.position as RowPosition | undefined;
        const row: RowPosition = raw === 'center' || raw === 'back' ? raw : 'front';
        buckets[row].push(index);
    });

    const placements: FormationPlacement[] = new Array(characters.length);
    const bandCenter = (band.top + band.bottom) / 2;
    const usableSpan = Math.max(
        1,
        band.bottom - band.top - COMBAT_ARENA_GEOMETRY.spriteBox - COMBAT_ARENA_GEOMETRY.floorMargin * 2,
    );

    (['front', 'center', 'back'] as const).forEach((row) => {
        const indices = buckets[row];
        const count = indices.length;
        if (count === 0) return;
        const rowIndex = ROW_INDEX[row];
        const x = COMBAT_ARENA_GEOMETRY.centerX -
            sideSign * (COMBAT_ARENA_GEOMETRY.centerGap + rowIndex * COMBAT_ARENA_GEOMETRY.rowGap);
        const pitch = count <= 1 ?
            0 :
            Math.min(
                COMBAT_ARENA_GEOMETRY.laneMaxPitch,
                Math.max(COMBAT_ARENA_GEOMETRY.laneMinPitch, usableSpan / (count - 1)),
            );

        indices.forEach((charIndex, rank) => {
            const lane = rank - (count - 1) / 2;
            const rawY = bandCenter + lane * pitch;
            const y = Math.min(
                band.bottom - COMBAT_ARENA_GEOMETRY.floorMargin,
                Math.max(band.top + COMBAT_ARENA_GEOMETRY.floorMargin, rawY),
            );
            placements[charIndex] = {
                x,
                y,
                row: rowIndex,
                lane,
            };
        });
    });

    return placements;
}
