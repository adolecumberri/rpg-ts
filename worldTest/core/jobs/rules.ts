import type { Character } from '../../../src';
import type { Job } from './Job';
import type { GrowthProfile } from '../config/growth';
import {
    DEFAULT_BASE,
    JOB_LEVEL_CAP,
    JOB_XP_PER_LEVEL,
    STAT_KEYS,
    jobStatMasteryScale,
    resolveGrowth,
} from '../config/growth';
// The merged Character.jobId field and the widened Statistics shape
// (magic, speed...) must be visible here for the bonus helpers.
import '../constants/damage';
import { ADVENTURER_JOB, ARCHER_JOB, MAGE_JOB, PIRATE_JOB, SOLDIER_JOB } from '../constants/jobs';
import { JOBS_ID, JobsId } from '@core/types/jobs';
import { JobStatKey } from '@core/constants/JobStatsLabels';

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

/**
 * Adds `levels` level-ups to the character: each one applies the
 * current job's per-level gains on top of the character's own stats.
 * The base never rebases; switching jobs only changes the FUTURE
 * gains. The stats keep their decimals (floats), so the fractional
 * progress of every level carries itself into the next one.
 */
export function applyGrowthLevels(character: Character, levels: number, heal = true): void {
    const resolved = resolveGrowth(growthProfileOf(character));
    for (const stat of STAT_KEYS) {
        if (stat === 'hp') continue;
        character.stats[stat] = (character.stats[stat] ?? DEFAULT_BASE[stat]) +
            levels * resolved.gainPerLevel[stat];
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
 * combat stats scale by jobStatMasteryScale (40% / 60% / 80% / 100%);
 * `taunt` stays unscaled so front-row tanks keep their aggro identity at JLv.1.
 */
export function scaledJobBonuses(job: Job, jobLevel: number): Partial<Record<JobStatKey, number>> {
    const scale = jobStatMasteryScale(jobLevel);
    const scaled: Partial<Record<JobStatKey, number>> = {};
    for (const stat in job.statBonuses) {
        const key = stat as JobStatKey;
        const bonus = job.statBonuses[key];
        if (bonus === undefined) continue;
        scaled[key] = key === 'taunt' ?
            bonus :
            Math.round(bonus * scale * 100) / 100;
    }
    return scaled;
}

/**
 * Adds the job's mastery-scaled stat bonuses straight to the character stats
 * (plain numbers, no statuses). Idempotent per call: call once when assigned.
 */
export function applyJobBonuses(character: Character, job: Job, jobLevel?: number): void {
    const stats = character.stats;
    const bonuses = scaledJobBonuses(job, resolvedJobLevel(character, job, jobLevel));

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
    const bonuses = scaledJobBonuses(job, resolvedJobLevel(character, job, jobLevel));

    for (const stat in bonuses) {
        const key = stat as JobStatKey;
        const bonus = bonuses[key];
        if (bonus === undefined) continue;
        stats[key] = Math.round(((stats[key] ?? 0) - bonus) * 100) / 100;
    }
}
