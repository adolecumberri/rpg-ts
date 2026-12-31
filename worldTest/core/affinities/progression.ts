import type { Character } from '../../../src';
import type { SkillId, SkillSpec } from '../skills';
import { definitionOf, resolveSkill, specOf } from '../skills';
import { hasStatusNamed } from '../statuses';
import { jobStatMasteryScale } from '../config/growth';
import type { Affinity, AffinityProgressState, AffinitySkillPlan } from './Affinity';
import {
    AFFINITY_LEVEL_CAP,
    AFFINITY_XP_PER_LEVEL,
    affinityOf,
    applyAffinityBonuses,
    removeAffinityBonuses,
} from './rules';

export type AffinityEnhancementChoice = {
    skillId: SkillId;
    currentLevel: number;
    nextLevel: number;
    currentSpec?: SkillSpec;
    nextSpec?: SkillSpec;
};

export type AffinityXpGrant = {
    character: Character;
    gained: number;
    levels: number;
    pendingPicks: number;
};

/** The character's affinity progress bucket, created lazily on first touch. */
export function affinityProgressOf(character: Character): AffinityProgressState {
    if (!character.affinityProgress) {
        character.affinityProgress = { xp: 0, skillLevels: {}, mastered: false, pendingPicks: 0 };
    }
    return character.affinityProgress;
}

/** The character's current affinity level (1..10). */
export function affinityLevelOf(character: Character): number {
    const state = affinityProgressOf(character);
    return Math.min(AFFINITY_LEVEL_CAP, Math.floor(state.xp / AFFINITY_XP_PER_LEVEL) + 1);
}

/** Affinity XP already earned inside the current level (0..99). */
export function affinityXpInLevelOf(character: Character): number {
    return affinityProgressOf(character).xp % AFFINITY_XP_PER_LEVEL;
}

/** Pending skill upgrade picks on the character's affinity. */
export function pendingAffinityPicks(character: Character): number {
    return affinityProgressOf(character).pendingPicks;
}

/** The combat skill that spends a turn to awaken this character's affinity. */
export function affinityActivationSkillId(character: Character): SkillId | undefined {
    return affinityOf(character)?.progression?.activationSkillId;
}

/** Whether the character's affinity has been awakened in the current battle. */
export function isAffinityAwakened(character: Character): boolean {
    const statusName = affinityOf(character)?.progression?.awakenedStatusName;
    if (!statusName) return false;
    return hasStatusNamed(character, statusName);
}

/**
 * Adds Affinity XP to the character's fixed affinity (capped at Lv.10).
 * Crossing a stat-mastery tier rescales the affinity's stat bonuses cleanly;
 * crossing upgrade levels queues picks for the player.
 */
export function grantAffinityXp(
    character: Character,
    amount: number,
): { levelsGained: number; pendingPicks: number } {
    const affinity = affinityOf(character);
    if (!affinity || !(amount > 0)) return { levelsGained: 0, pendingPicks: 0 };

    const state = affinityProgressOf(character);
    const before = affinityLevelOf(character);
    state.xp = Math.min(
        AFFINITY_LEVEL_CAP * AFFINITY_XP_PER_LEVEL,
        state.xp + Math.round(amount),
    );
    const after = affinityLevelOf(character);

    if (jobStatMasteryScale(after) !== jobStatMasteryScale(before)) {
        const wasAlive = character.stats.hp > 0;
        const hpBefore = character.stats.hp;
        const maxBefore = character.stats.totalHp;
        removeAffinityBonuses(character, affinity, before);
        applyAffinityBonuses(character, affinity, after);
        const maxDelta = character.stats.totalHp - maxBefore;
        if (wasAlive && maxDelta > 0) {
            character.stats.hp = Math.min(character.stats.totalHp, hpBefore + maxDelta);
        } else {
            character.stats.hp = Math.min(character.stats.totalHp, hpBefore);
        }
    }

    let picks = 0;
    for (let level = before + 1; level <= after; level++) {
        if ((affinity.progression?.enhancementAt ?? []).indexOf(level) !== -1) picks += 1;
    }
    state.pendingPicks += picks;
    if (after >= AFFINITY_LEVEL_CAP) state.mastered = true;

    return { levelsGained: after - before, pendingPicks: state.pendingPicks };
}

/**
 * Transfers combat-accumulated Affinity XP to each participating character
 * at the end of a fight, ONLY if the character finishes still alive.
 * Fallen characters forfeit any affinity XP accumulated during that battle.
 */
export function settleBattleAffinityXp(
    participants: Iterable<Character>,
    accumulatedByActorId: Readonly<Record<string, number>>,
): AffinityXpGrant[] {
    const grants: AffinityXpGrant[] = [];
    for (const character of participants) {
        if (character.stats.hp <= 0 || character.stats.isAlive <= 0) continue;
        const accumulated = accumulatedByActorId[character.id] ?? 0;
        if (!(accumulated > 0)) continue;
        if (!affinityOf(character)) continue;
        const result = grantAffinityXp(character, accumulated);
        grants.push({
            character,
            gained: accumulated,
            levels: result.levelsGained,
            pendingPicks: result.pendingPicks,
        });
    }
    return grants;
}

function planOf(affinity: Affinity, skillId: SkillId): AffinitySkillPlan | undefined {
    return affinity.progression?.skills.find((plan) => plan.skillId === skillId);
}

/** Whether the character's fixed affinity teaches the given skill id. */
export function affinityTeaches(character: Character, skillId: SkillId): boolean {
    const affinity = affinityOf(character);
    if (!affinity) return false;
    if (affinity.progression?.activationSkillId === skillId) return true;
    return Boolean(planOf(affinity, skillId));
}

/** Skills the character's fixed affinity has unlocked at its current level (available once awakened). */
export function ownedAffinitySkills(character: Character): SkillId[] {
    const affinity = affinityOf(character);
    if (!affinity) return [];
    const level = affinityLevelOf(character);
    const owned: SkillId[] = [];
    for (const plan of affinity.progression?.skills ?? []) {
        if (plan.atAffinityLevel <= level && owned.indexOf(plan.skillId) === -1) {
            owned.push(plan.skillId);
        }
    }
    return owned;
}

/** Current skill level (1..maxLevel) of an affinity skill on this character. */
export function affinitySkillLevelOf(character: Character, skillId: SkillId): number {
    return affinityProgressOf(character).skillLevels[skillId] ?? 1;
}

/** Whether the character's affinity currently grants the given passive skill. */
export function affinityHasPassive(character: Character, skillId: SkillId): boolean {
    const affinity = affinityOf(character);
    if (!affinity) return false;
    const plan = planOf(affinity, skillId);
    if (!plan) return false;
    const passive = plan.passive || definitionOf(skillId)?.passive;
    return Boolean(passive && plan.atAffinityLevel <= affinityLevelOf(character));
}

/** Every unlocked passive skill taught by the character's fixed affinity. */
export function affinityPassiveSkillIdsOf(character: Character): SkillId[] {
    const affinity = affinityOf(character);
    if (!affinity) return [];
    const level = affinityLevelOf(character);
    const ids: SkillId[] = [];
    for (const plan of affinity.progression?.skills ?? []) {
        const passive = plan.passive || definitionOf(plan.skillId)?.passive;
        if (!passive || plan.atAffinityLevel > level) continue;
        if (ids.indexOf(plan.skillId) === -1) ids.push(plan.skillId);
    }
    return ids;
}

/** Owned affinity skills eligible for a skill upgrade pick (level < maxLevel). */
export function enhanceableAffinitySkillsOf(character: Character): AffinityEnhancementChoice[] {
    const affinity = affinityOf(character);
    if (!affinity) return [];
    const level = affinityLevelOf(character);
    const choices: AffinityEnhancementChoice[] = [];
    for (const plan of affinity.progression?.skills ?? []) {
        if (plan.atAffinityLevel > level) continue;
        const definition = definitionOf(plan.skillId);
        const maxLevel = plan.maxLevel ?? definition?.maxLevel ?? 3;
        const currentLevel = affinitySkillLevelOf(character, plan.skillId);
        if (currentLevel >= maxLevel) continue;
        choices.push({
            skillId: plan.skillId,
            currentLevel,
            nextLevel: currentLevel + 1,
            currentSpec: definition ? resolveSkill(definition, currentLevel) : specOf(plan.skillId, currentLevel),
            nextSpec: definition ? resolveSkill(definition, currentLevel + 1) : specOf(plan.skillId, currentLevel + 1),
        });
    }
    return choices;
}

/** Spends one pending affinity upgrade pick on the given skill. */
export function applyAffinityEnhancement(character: Character, skillId: SkillId): boolean {
    const state = affinityProgressOf(character);
    if (state.pendingPicks <= 0) return false;
    const eligible = enhanceableAffinitySkillsOf(character).some((choice) => choice.skillId === skillId);
    if (!eligible) return false;
    state.skillLevels[skillId] = (state.skillLevels[skillId] ?? 1) + 1;
    state.pendingPicks -= 1;
    return true;
}
