import type { Character } from '../../../src';
import type { Affinity } from './Affinity';
import type { StatKey } from '../config/growth';
import {
    JOB_LEVEL_CAP,
    JOB_XP_PER_LEVEL,
    SCALABLE_STAT_KEYS,
    handicapMultiplierOf,
    jobStatMasteryScale,
} from '../config/growth';
import '../constants/damage';
import { TEST_GATE_AFFINITY } from '../constants/affinities';
import { AFFINITY_ID } from '@core/types/affinities';
import type { AffinityId } from '@core/types/affinities';
import type { JobStatKey } from '@core/constants/JobStatsLabels';

export const AFFINITY_XP_PER_LEVEL = JOB_XP_PER_LEVEL;
export const AFFINITY_LEVEL_CAP = JOB_LEVEL_CAP;

const AFFINITIES_BY_ID: Record<AffinityId, Affinity> = {
    [AFFINITY_ID.TEST_GATE]: TEST_GATE_AFFINITY,
};

/** The Affinity with the given id, if it exists. */
export function affinityById(affinityId: AffinityId): Affinity | undefined {
    return AFFINITIES_BY_ID[affinityId];
}

/** The fixed Affinity assigned to this character, if any. */
export function affinityOf(character: Character): Affinity | undefined {
    if (!character.affinityId) return undefined;
    return AFFINITIES_BY_ID[character.affinityId];
}

function resolvedAffinityLevel(character: Character, explicitLevel?: number): number {
    if (explicitLevel !== undefined) {
        return Math.min(AFFINITY_LEVEL_CAP, Math.max(1, explicitLevel));
    }
    const xp = character.affinityProgress?.xp ?? 0;
    return Math.min(AFFINITY_LEVEL_CAP, Math.floor(xp / AFFINITY_XP_PER_LEVEL) + 1);
}

/**
 * Resolves an affinity's stat bonuses at a given affinity level (1..10):
 * follows the exact same mastery scaling (40% / 60% / 80% / 100%) and
 * handicap rules as Jobs.
 */
export function scaledAffinityBonuses(
    affinity: Affinity,
    affinityLevel: number,
    handicapPercent?: number,
): Partial<Record<JobStatKey, number>> {
    const scale = jobStatMasteryScale(affinityLevel);
    const handicap = handicapMultiplierOf(handicapPercent);
    const scaled: Partial<Record<JobStatKey, number>> = {};
    for (const [stat, bonus] of Object.entries(affinity.statBonuses)) {
        const key = stat as JobStatKey;
        if (bonus === undefined) continue;
        if (key === 'taunt') {
            scaled[key] = bonus;
            continue;
        }
        const factor = SCALABLE_STAT_KEYS.has(key as StatKey) ? scale * handicap : scale;
        scaled[key] = Math.round(bonus * factor * 100) / 100;
    }
    return scaled;
}

/**
 * Adds the affinity's mastery-scaled stat bonuses straight to the character stats.
 * Call once when assigning the character's fixed affinity.
 */
export function applyAffinityBonuses(
    character: Character,
    affinity: Affinity,
    affinityLevel?: number,
): void {
    const stats = character.stats;
    const bonuses = scaledAffinityBonuses(
        affinity,
        resolvedAffinityLevel(character, affinityLevel),
        character.handicapPercent,
    );

    for (const [stat, bonus] of Object.entries(bonuses)) {
        const key = stat as JobStatKey;
        if (bonus === undefined) continue;
        stats[key] = Math.round(((stats[key] ?? 0) + bonus) * 100) / 100;
    }
}

/**
 * Removes the affinity's mastery-scaled stat bonuses from the character stats
 * (used when crossing a mastery tier to re-apply at the higher scale).
 */
export function removeAffinityBonuses(
    character: Character,
    affinity: Affinity,
    affinityLevel?: number,
): void {
    const stats = character.stats;
    const bonuses = scaledAffinityBonuses(
        affinity,
        resolvedAffinityLevel(character, affinityLevel),
        character.handicapPercent,
    );

    for (const [stat, bonus] of Object.entries(bonuses)) {
        const key = stat as JobStatKey;
        if (bonus === undefined) continue;
        stats[key] = Math.round(((stats[key] ?? 0) - bonus) * 100) / 100;
    }
}
