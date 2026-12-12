import type { Character } from '../../../src';
import type { Job, JobPosition } from './Job';
import type { CharacterStatScaling, GrowthProfile, StatKey } from '../config/growth';
import {
    DEFAULT_BASE,
    JOB_LEVEL_CAP,
    JOB_XP_PER_LEVEL,
    SCALABLE_STAT_KEYS,
    STAT_KEYS,
    handicapMultiplierOf,
    jobStatMasteryScale,
    resolveGrowth,
    statMultiplierFor,
} from '../config/growth';
// The merged Character.jobId field and the widened Statistics shape
// (magic, speed...) must be visible here for the bonus helpers.
import '../constants/damage';
import { ADVENTURER_JOB, ARCHER_JOB, MAGE_JOB, PIRATE_JOB, SOLDIER_JOB } from '../constants/jobs';
import { JOBS_ID, JobsId } from '@core/types/jobs';
import { JobStatKey } from '@core/constants/JobStatsLabels';
import { SLOT_ORDER, equipmentTypeMatches } from '../types/equipment';

const JOBS_BY_ID: Record<JobsId, Job> = {
    [JOBS_ID.SOLDIER_JOB]: SOLDIER_JOB,
    [JOBS_ID.ARCHER_JOB]: ARCHER_JOB,
    [JOBS_ID.MAGE_JOB]: MAGE_JOB,
    [JOBS_ID.PIRATE_JOB]: PIRATE_JOB,
    [JOBS_ID.ADVENTURER_JOB]: ADVENTURER_JOB,
}


/**
 * The job a character holds right now: the jobId assigned through
 * `setJob` when the player swapped it, or the default job derived
 * from the character id. Undefined for characters without a job.
 */
export function heldJobOf(character: Character): Job | undefined {
    if (character.jobId) {
        const held = JOBS_BY_ID[character.jobId];
        if (held) return held;
    }
}


/**
 * The growth ratios the character levels with: the HELD job's (so
 * switching jobs switches the future gains), the ones the generator
 * attached at creation, or the neutral default (ratio 1 everywhere).
 */
export function growthProfileOf(character: Character): GrowthProfile {
    return heldJobOf(character)?.growth ?? character.growthProfile ?? {};
}

/** The character's invisible per-stat seed, variance, and handicap dials. */
export function characterStatScalingOf(character: Character): CharacterStatScaling {
    return {
        seed: character.seed,
        variancePercent: character.variancePercent,
        handicapPercent: character.handicapPercent,
    };
}

/**
 * Adds `levels` level-ups to the character: each one applies the
 * current job's per-level gains scaled by the character's invisible
 * handicap & seeded variance. The base never rebases; switching jobs
 * only changes the FUTURE gains.
 */
export function applyGrowthLevels(character: Character, levels: number, heal = true): void {
    const resolved = resolveGrowth(growthProfileOf(character));
    const scaling = characterStatScalingOf(character);
    for (const stat of STAT_KEYS) {
        if (stat === 'hp') continue;
        const gain = resolved.gainPerLevel[stat] * statMultiplierFor(stat, scaling);
        character.stats[stat] = (character.stats[stat] ?? DEFAULT_BASE[stat]) + levels * gain;
    }
    if (heal) {
        character.stats.hp = character.stats.totalHp;
        character.stats.isAlive = 1;
    }
}

/**
 * Wires the live level-up handler: every level adds the CURRENT job's
 * gains (resolved at level-up time, so a job change takes effect from
 * the next level).
 */
export function wireCharacterGrowth(character: Character): void {
    character.experience.onLevelUpHandler = () => applyGrowthLevels(character, 1);
}

/** The job with the given id, if it exists. */
export function jobById(jobId: JobsId): Job | undefined {
    return JOBS_BY_ID[jobId];
}


function resolvedJobLevel(character: Character, job: Job, explicitLevel?: number): number {
    if (explicitLevel !== undefined) return Math.min(JOB_LEVEL_CAP, Math.max(1, explicitLevel));
    const xp = character.jobProgress?.[job.id]?.xp ?? 0;
    return Math.min(JOB_LEVEL_CAP, Math.floor(xp / JOB_XP_PER_LEVEL) + 1);
}

/**
 * Resolves a job's stat bonuses at a given job level (1..10):
 * combat stats scale by jobStatMasteryScale (40% / 60% / 80% / 100%) and the
 * character's handicapPercent; `taunt` stays unscaled so front-row tanks keep
 * their aggro identity at JLv.1.
 */
export function scaledJobBonuses(
    job: Job,
    jobLevel: number,
    handicapPercent?: number,
): Partial<Record<JobStatKey, number>> {
    const scale = jobStatMasteryScale(jobLevel);
    const handicap = handicapMultiplierOf(handicapPercent);
    const scaled: Partial<Record<JobStatKey, number>> = {};
    for (const stat in job.statBonuses) {
        const key = stat as JobStatKey;
        const bonus = job.statBonuses[key];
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
 * Adds the job's mastery-scaled stat bonuses straight to the character stats
 * (plain numbers, no statuses). Idempotent per call: call once when assigned.
 */
export function applyJobBonuses(character: Character, job: Job, jobLevel?: number): void {
    const stats = character.stats;
    const bonuses = scaledJobBonuses(
        job,
        resolvedJobLevel(character, job, jobLevel),
        character.handicapPercent,
    );

    for (const stat in bonuses) {
        const key = stat as JobStatKey;
        const bonus = bonuses[key];
        if (bonus === undefined) continue;
        stats[key] = Math.round(((stats[key] ?? 0) + bonus) * 100) / 100;
    }
}

/**
 * Removes the job's mastery-scaled stat bonuses from the character stats.
 * Must be called exactly once per applied job (before a swap or mastery change).
 */
export function removeJobBonuses(character: Character, job: Job, jobLevel?: number): void {
    const stats = character.stats;
    const bonuses = scaledJobBonuses(
        job,
        resolvedJobLevel(character, job, jobLevel),
        character.handicapPercent,
    );

    for (const stat in bonuses) {
        const key = stat as JobStatKey;
        const bonus = bonuses[key];
        if (bonus === undefined) continue;
        stats[key] = Math.round(((stats[key] ?? 0) - bonus) * 100) / 100;
    }
}

export type ResolvedCharacterPosition = {
    position: JobPosition;
    /** Human-readable explanation, e.g. "Archer + Knife" or "Mage". */
    reason: string;
};

/**
 * Resolves a character's battle row from its held job and currently equipped
 * loadout using the job's ordered `positionRules` ("if wearing X, move to Y").
 */
export function resolveCharacterPosition(character: Character): ResolvedCharacterPosition {
    const job = heldJobOf(character);
    if (!job) {
        return { position: character.position ?? 'front', reason: 'Default' };
    }
    const items = character.loadout ?
        SLOT_ORDER.flatMap((slot) => character.loadout?.items[slot] ?? []) :
        [];
    for (const rule of job.positionRules) {
        const needed = rule.minCount ?? 1;
        let matches = 0;
        for (const item of items) {
            const type = item.definition.equipmentType;
            if (type && equipmentTypeMatches([rule.when], type)) {
                matches += 1;
                if (matches >= needed) {
                    const tag = rule.label ?? rule.when;
                    return { position: rule.position, reason: `${job.title} + ${tag}` };
                }
            }
        }
    }
    return { position: job.position, reason: job.title };
}

/**
 * Syncs `character.position` to the rule-derived battle row whenever the
 * character holds a job (jobless creatures keep their authored row).
 */
export function syncCharacterPosition(character: Character): JobPosition {
    const job = heldJobOf(character);
    if (!job) return character.position;
    const { position } = resolveCharacterPosition(character);
    character.position = position;
    return position;
}
