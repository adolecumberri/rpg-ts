import type { Character } from '../../../src';
import type { SkillSpec } from '../skills';
import { definitionOf, isSkillId, resolveSkill, specOf } from '../skills';
import { JOB_LEVEL_CAP, JOB_XP_PER_LEVEL, jobStatMasteryScale } from '../config/growth';
import { applyJobBonuses, heldJobOf, jobById, removeJobBonuses } from './rules';
import type { Job, JobProgressState, JobSkillPlan } from './Job';
import { JobsId } from '@core/types/jobs';
import type { MissionType } from '../xp/xpConfig';
import { missionJobXpFor } from '../xp/xpSystem';
import {
    affinityHasPassive,
    affinityPassiveSkillIdsOf,
    affinitySkillLevelOf,
    affinityTeaches,
} from '../affinities/progression';

// ---------------------------------------------------------------------------
// Job progression: every character owns a progress bucket PER JOB (xp,
// enhancement picks, mastery). Job xp arrives from missions; every 100
// xp is one job level (cap 10). The job's `progression` declares what
// each level teaches: skills at levels 1/3/5, enhancement picks at
// 2/5/8/10, and stat mastery tiers at 1 (40%), 4 (60%), 7 (80%) and 10 (100%).
// ---------------------------------------------------------------------------

export { JOB_XP_PER_LEVEL, JOB_LEVEL_CAP };

/** The character's progress bucket in the given job (its held job by
 *  default), created lazily on first touch. */
export function jobProgressOf(character: Character, jobId?: string): JobProgressState {
    const job = jobId ? undefined : heldJobOf(character);
    const id = jobId ?? job?.id ?? 'none';
    if (!character.jobProgress) character.jobProgress = {};
    let state = character.jobProgress[id];
    if (!state) {
        state = { xp: 0, skillLevels: {}, mastered: false, pendingPicks: 0 };
        character.jobProgress[id] = state;
    }
    return state;
}

/** The character's level in a job (its held job by default): 1..7. */
export function jobLevelOf(character: Character, jobId?: string): number {
    const state = jobProgressOf(character, jobId);
    return Math.min(JOB_LEVEL_CAP, Math.floor(state.xp / JOB_XP_PER_LEVEL) + 1);
}

/** The xp already earned inside the current job level (0..99). */
export function jobXpInLevelOf(character: Character, jobId?: string): number {
    return jobProgressOf(character, jobId).xp % JOB_XP_PER_LEVEL;
}

/**
 * Adds job xp to the character's HELD job (capped at level 7). Levels
 * crossed that grant enhancement picks queue them for the player's
 * choice; reaching the cap masters the job. Returns the levels gained
 * and the picks now waiting.
 */
export function grantJobXp(
    character: Character,
    amount: number,
): { levelsGained: number; pendingPicks: number } {
    const job = heldJobOf(character);
    if (!job) return { levelsGained: 0, pendingPicks: 0 };
    const state = jobProgressOf(character, job.id);
    const before = jobLevelOf(character, job.id);
    state.xp = Math.min(
        JOB_LEVEL_CAP * JOB_XP_PER_LEVEL,
        state.xp + Math.max(0, Math.round(amount)),
    );
    const after = jobLevelOf(character, job.id);
    if (jobStatMasteryScale(after) !== jobStatMasteryScale(before)) {
        const wasAlive = character.stats.hp > 0;
        const hpBefore = character.stats.hp;
        const maxBefore = character.stats.totalHp;
        removeJobBonuses(character, job, before);
        applyJobBonuses(character, job, after);
        const maxDelta = character.stats.totalHp - maxBefore;
        if (wasAlive && maxDelta > 0) {
            character.stats.hp = Math.min(character.stats.totalHp, hpBefore + maxDelta);
        } else {
            character.stats.hp = Math.min(character.stats.totalHp, hpBefore);
        }
    }
    let picks = 0;
    for (let level = before + 1; level <= after; level++) {
        if ((job.progression?.enhancementAt ?? []).indexOf(level) !== -1) picks += 1;
    }
    state.pendingPicks += picks;
    if (after >= JOB_LEVEL_CAP) state.mastered = true;
    return { levelsGained: after - before, pendingPicks: state.pendingPicks };
}

/**
 * Grants global crew Job XP to every owned character's held job based
 * on the mission type dictionary (MISSION_JOB_XP).
 * Returns the deduplicated names of characters that leveled up or
 * unlocked an enhancement pick.
 */
export function grantCrewJobXp(
    characters: Iterable<Character>,
    missionType: MissionType,
    sentCount = 1,
): string[] {
    const amount = missionJobXpFor(missionType, sentCount);
    if (!(amount > 0)) return [];
    const levelUps: string[] = [];
    for (const character of characters) {
        const result = grantJobXp(character, amount);
        if ((result.levelsGained > 0 || result.pendingPicks > 0) && levelUps.indexOf(character.name) === -1) {
            levelUps.push(character.name);
        }
    }
    return levelUps;
}

/** The rank plan of a skill in the job's ladder (undefined when the
 *  job does not teach the skill). */
function planOf(job: Job, skillId: string): JobSkillPlan | undefined {
    return job.progression?.skills.find((plan) => plan.skillId === skillId);
}

/** Every job the character has held (the current one included). */
export function heldJobsOf(character: Character): string[] {
    const held = character.heldJobs ? [...character.heldJobs] : [];
    const current = heldJobOf(character)?.id;
    if (current && held.indexOf(current) === -1) held.push(current);
    return held;
}

/** The skills the given job has taught the character so far (the held
 *  job by default): ladder skills unlocked at the character's job level
 *  in THAT job. */
export function ownedJobSkills(character: Character, jobId?: JobsId): string[] {
    const job = jobId ? jobById(jobId) : heldJobOf(character);
    if (!job) return [];
    const level = jobLevelOf(character, job.id);
    const owned: string[] = [];
    for (const plan of job.progression?.skills ?? []) {
        if (plan.atJobLevel <= level && owned.indexOf(plan.skillId) === -1) {
            owned.push(plan.skillId);
        }
    }
    return owned;
}

/** The job feeding the second skill slot (undefined = empty slot). */
export function secondaryJobOf(character: Character): Job | undefined {
    return character.secondaryJobId ? jobById(character.secondaryJobId) : undefined;
}

/** The skills the second slot's job has taught the character. */
export function secondaryJobSkillsOf(character: Character): string[] {
    return character.secondaryJobId ? ownedJobSkills(character, character.secondaryJobId) : [];
}

/** The job that teaches the skill: the held job first, then the second
 *  slot's job. Undefined for own/tree/default skills. */
export function jobTeaching(character: Character, skillId: string): Job | undefined {
    const held = heldJobOf(character);
    if (held && planOf(held, skillId)) return held;
    const secondary = secondaryJobOf(character);
    if (secondary && planOf(secondary, skillId)) return secondary;
    return undefined;
}

/** The current level (1..3) of a job or affinity skill. */
export function skillRankOf(character: Character, skillId: string, jobId?: string): number {
    if (!jobId && !jobTeaching(character, skillId) && isSkillId(skillId) && affinityTeaches(character, skillId)) {
        return affinitySkillLevelOf(character, skillId);
    }
    const state = jobProgressOf(
        character,
        jobId ?? jobTeaching(character, skillId)?.id ?? heldJobOf(character)?.id,
    );
    return state.skillLevels[skillId] ?? 1;
}

/**
 * Whether the character has the passive skill equipped/known in any of the
 * five places a passive can live: the held job's ladder, the second job's
 * ladder, the character's fixed affinity ladder, passive slot 1 or passive slot 2.
 */
export function hasPassive(character: Character, skillId: string): boolean {
    for (const job of [heldJobOf(character), secondaryJobOf(character)]) {
        if (!job) continue;
        const plan = planOf(job, skillId);
        if (!plan) continue;
        const passive = plan.passive || definitionOf(skillId)?.passive;
        if (passive && plan.atJobLevel <= jobLevelOf(character, job.id)) return true;
    }
    if (isSkillId(skillId) && affinityHasPassive(character, skillId)) return true;
    return (character.passiveSlots ?? []).indexOf(skillId) !== -1;
}

/** Every passive skill the character currently has. */
export function passiveSkillIdsOf(character: Character): string[] {
    const ids: string[] = [];
    for (const job of [heldJobOf(character), secondaryJobOf(character)]) {
        if (!job) continue;
        for (const plan of job.progression?.skills ?? []) {
            const passive = plan.passive || definitionOf(plan.skillId)?.passive;
            if (!passive) continue;
            if (plan.atJobLevel > jobLevelOf(character, job.id)) continue;
            if (ids.indexOf(plan.skillId) === -1) ids.push(plan.skillId);
        }
    }
    for (const id of affinityPassiveSkillIdsOf(character)) {
        if (ids.indexOf(id) === -1) ids.push(id);
    }
    for (const id of character.passiveSlots ?? []) {
        if (id && ids.indexOf(id) === -1) ids.push(id);
    }
    return ids;
}

/**
 * Mastery weapon proficiency: a passive with `mastery.proficiency` widens
 * the weapon types the character may equip, on top of the held job's
 * allowlist. Used by equipment validation and by the job-change cleanup.
 */
export function masteryAllowsWeapon(character: Character, weaponType: string): boolean {
    for (const skillId of passiveSkillIdsOf(character)) {
        const spec = specOf(skillId);
        if (!spec?.mastery?.proficiency) continue;
        if (spec.mastery.weaponType === weaponType) return true;
    }
    return false;
}

/**
 * Resolves a skill id against the character's job progression: the spec of
 * the level the character currently has in its held job (level 1 for skills
 * the job does not teach). Own skills are always level 1.
 */
export function specForSkill(character: Character, skillId: string): SkillSpec | undefined {
    const definition = definitionOf(skillId);
    if (!definition) return specOf(skillId);
    const job = jobTeaching(character, skillId);
    if (job) return resolveSkill(definition, skillRankOf(character, skillId, job.id));
    if (isSkillId(skillId) && affinityTeaches(character, skillId)) {
        return resolveSkill(definition, affinitySkillLevelOf(character, skillId));
    }
    return resolveSkill(definition, 1);
}

export type EnhancementChoice = {
    skillId: string;
    currentRank: number;
    nextRank: number;
    currentSpec?: SkillSpec;
    nextSpec?: SkillSpec;
};

/** The owned skills the player may enhance right now (level < maxLevel). */
export function enhanceableSkillsOf(character: Character): EnhancementChoice[] {
    const job = heldJobOf(character);
    if (!job) return [];
    const level = jobLevelOf(character, job.id);
    const choices: EnhancementChoice[] = [];
    for (const plan of job.progression?.skills ?? []) {
        if (plan.atJobLevel > level) continue;
        const definition = definitionOf(plan.skillId);
        const maxLevel = plan.maxLevel ?? definition?.maxLevel ?? 3;
        const rank = skillRankOf(character, plan.skillId);
        if (rank >= maxLevel) continue;
        choices.push({
            skillId: plan.skillId,
            currentRank: rank,
            nextRank: rank + 1,
            currentSpec: definition ? resolveSkill(definition, rank) : specOf(plan.skillId, rank),
            nextSpec: definition ? resolveSkill(definition, rank + 1) : specOf(plan.skillId, rank + 1),
        });
    }
    return choices;
}

/** Spends one pending enhancement pick on the skill (must be owned and
 *  below rank 3). Returns whether the pick was applied. */
export function applyEnhancement(character: Character, skillId: string): boolean {
    const job = heldJobOf(character);
    const state = jobProgressOf(character, job?.id);
    if (state.pendingPicks <= 0) return false;
    const eligible = enhanceableSkillsOf(character).some((choice) => choice.skillId === skillId);
    if (!eligible) return false;
    state.skillLevels[skillId] = (state.skillLevels[skillId] ?? 1) + 1;
    state.pendingPicks -= 1;
    return true;
}

/** The enhancement picks waiting for the player's choice (held job). */
export function pendingJobPicks(character: Character): number {
    const job = heldJobOf(character);
    return job ? jobProgressOf(character, job.id).pendingPicks : 0;
}
