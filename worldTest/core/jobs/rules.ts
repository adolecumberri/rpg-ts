import type { Character } from '../../../src';
import type { Job } from './Job';
import type { GrowthProfile } from '../config/growth';
import { DEFAULT_BASE, STAT_KEYS, resolveGrowth } from '../config/growth';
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


/**
 * Adds the job's stat bonuses straight to the character stats (plain
 * numbers, no statuses). Idempotent per call: call it once when the
 * job is assigned.
 */
export function applyJobBonuses(character: Character, job: Job): void {
    const stats = character.stats;

    for (const stat in job.statBonuses) {
        const bonus = job.statBonuses[stat as JobStatKey];

        if (bonus === undefined) continue;

        stats[stat as JobStatKey] = (stats[stat as JobStatKey] ?? 0) + bonus;
    }
}

/**
 * Removes the job's stat bonuses from the character stats. Must be
 * called exactly once per applied job (before a swap or removal).
 */
export function removeJobBonuses(character: Character, job: Job): void {
    const stats = character.stats;

    for (const stat in job.statBonuses) {
        const bonus = job.statBonuses[stat as JobStatKey];

        if (bonus === undefined) continue;

        stats[stat as JobStatKey] = (stats[stat as JobStatKey] ?? 0) - bonus;
    }
}
