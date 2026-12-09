import type { Character } from '../../../src';
// Pulls in the interface merges (rangeOf on Statistics/ItemDefinition).
import '../constants/damage';
import { equippedItemsOf } from '../equipment/loadout';
import type { RangeOf } from '../constants/ranges';

export type { RangeOf } from '../constants/ranges';

// ---------------------------------------------------------------------------
// Rows and attack reach. A battle formation has three rows (front,
// center, back); a character's row comes from its position in the team
// order (2 per row). Attack reach decides which ENEMY rows a fighter can
// hit: 'short' reaches the closest filled row, 'long' that row plus the
// next filled one, 'all' every row. SKILL_SPECS/spells default to 'all'.
// ---------------------------------------------------------------------------

export type RowPosition = 'front' | 'center' | 'back';

// Rows in front-to-back order (index 0 = closest to the enemy).
export const ROWS: RowPosition[] = ['front', 'center', 'back'];

/** Maximum units allowed in a single formation row (up to 12 total per fight). */
export const MAX_UNITS_PER_ROW = 6;

/** The character's own reach: its weapon's rangeOf, else its stat. */
export function effectiveRangeOf(character: Character): RangeOf {
    const weapon = equippedItemsOf(character)
        .find((item) => item.definition.rangeOf);
    // rangeOf is a string stat with no modifiers: read it raw through
    // the enhanced Statistics (getStat is for numeric stats).
    return weapon?.definition.rangeOf ?? character.stats.rangeOf ?? 'short';
}

/**
 * Reach of a skill from the attacker's POV: explicit `spec.rangeOf` wins,
 * defaulting to `'all'` for spells and ranged techniques.
 */
export function effectiveSkillRangeOf(
    spec: { rangeOf?: RangeOf },
    _actor?: Character,
): RangeOf {
    return spec.rangeOf ?? 'all';
}

/**
 * The formation row a weapon reach belongs in: bows (all) stand in the
 * back row, staffs (long) in the center, and swords and bare hands up
 * front.
 */
export function rowForRange(range: RangeOf): RowPosition {
    if (range === 'all') return 'back';
    if (range === 'long') return 'center';
    return 'front';
}

/**
 * The enemy rows the given range can hit, given which enemy rows are
 * occupied. 'short': the closest filled row only. 'long': the closest
 * filled row plus the next filled one. 'all': every occupied row.
 */
export function reachableRows(range: RangeOf, occupiedRows: RowPosition[]): RowPosition[] {
    if (occupiedRows.length === 0) return [];
    if (range === 'all') return [...occupiedRows];

    const ordered = ROWS.filter((row) => occupiedRows.indexOf(row) !== -1);
    const closest = ordered[0];
    if (range === 'short') return [closest];

    const next = ordered.find((row) => row !== closest);
    return next ? [closest, next] : [closest];
}

export type RowEntry = { character: Character; row: RowPosition };

/**
 * The enemy characters a fighter can target, given its range and the
 * enemy formation (with rows). Used by the target pickers and the AI.
 */
export function reachableTargets(
    range: RangeOf,
    enemies: RowEntry[],
): Character[] {
    const occupied = ROWS.filter((row) =>
        enemies.some((entry) => entry.row === row && entry.character.stats.hp > 0),
    );
    const rows = reachableRows(range, occupied);
    return enemies.filter(
        (entry) => rows.indexOf(entry.row) !== -1 && entry.character.stats.hp > 0,
    ).map((entry) => entry.character);
}

/** Row entries of a team: each character's own chosen position. */
export function rowEntriesOf(team: Character[]): RowEntry[] {
    return team.map((character) => ({
        character,
        row: (character.position as RowPosition) ?? 'front',
    }));
}

/** Number of characters currently assigned to a given formation row. */
export function rowCountOf(team: readonly Character[], row: RowPosition): number {
    return team.filter((character) => ((character.position as RowPosition) ?? 'front') === row).length;
}

/**
 * Resolves a piercing line starting at `primaryTargetId`: hits the chosen
 * primary target plus 1 alive enemy in each occupied row strictly behind it
 * (`front -> center -> back`), aligned to the closest lane index so forecast
 * previews and combat execution always match deterministically.
 */
export function pierceLineTargets(
    primaryTargetId: string,
    enemies: RowEntry[],
): Character[] {
    const alive = enemies.filter((entry) => entry.character.stats.hp > 0);
    const primary = alive.find((entry) => entry.character.id === primaryTargetId);
    if (!primary) return [];

    const byRow = (row: RowPosition) => alive.filter((entry) => entry.row === row);
    const laneFraction = (index: number, count: number) => (count <= 1 ? 0.5 : index / (count - 1));

    const primaryRowIndex = ROWS.indexOf(primary.row);
    const primaryRowUnits = byRow(primary.row);
    const primaryIndex = primaryRowUnits.findIndex((entry) => entry.character.id === primary.character.id);
    const targetFrac = laneFraction(Math.max(0, primaryIndex), primaryRowUnits.length);

    const picked: Character[] = [primary.character];
    for (let rowIdx = primaryRowIndex + 1; rowIdx < ROWS.length; rowIdx++) {
        const candidates = byRow(ROWS[rowIdx]);
        if (candidates.length === 0) continue;
        let best = candidates[0];
        let bestDist = Infinity;
        candidates.forEach((candidate, index) => {
            const dist = Math.abs(laneFraction(index, candidates.length) - targetFrac);
            if (dist < bestDist) {
                bestDist = dist;
                best = candidate;
            }
        });
        picked.push(best.character);
    }
    return picked;
}
