import type { Character } from '../../../src';
import { kindOfElement } from '../constants/damage';
import { DamageComposer } from '../damage/composer';
import { kindMultiplierFor } from '../damage/general';
import { attackComponentsOf, defenceLayersOf } from '../damage/layers';
import type { SkillSpec, SkillTag } from '../skills';
import { inferSkillTags } from './combatAi';
import { BEHAVIORS } from './behaviors';
import type { BehaviorId, BehaviorProfile } from './behaviors';
import {
    effectiveRangeOf,
    effectiveSkillRangeOf,
    pierceLineTargets,
    reachableTargets,
    rowEntriesOf,
} from './range';

// ---------------------------------------------------------------------------
// Matchup-aware behavior selector: turns an AI profile into ONE concrete
// action, respecting weapon/skill range and evaluating expected mitigated
// damage against each reachable enemy so archers hunt low-DEF mages and
// mages nuke low-M.DEF warriors.
// ---------------------------------------------------------------------------

export type BehaviorAction =
    | { kind: 'skill'; behavior: BehaviorId; spec: SkillSpec; targetIds: string[] }
    | { kind: 'attack'; behavior?: BehaviorId; targetId: string };

function tagsOf(spec: SkillSpec, actor?: Character): SkillTag[] {
    if (spec.tags && spec.tags.length > 0) return spec.tags;
    return inferSkillTags(spec, actor);
}

function hasAnyTag(spec: SkillSpec, tags: SkillTag[], actor?: Character): boolean {
    const own = tagsOf(spec, actor);
    return tags.some((tag) => own.indexOf(tag) !== -1);
}

function living(side: Character[]): Character[] {
    return side.filter((character) => character.stats.hp > 0);
}

function positiveCount(character: Character): number {
    let count = 0;
    for (const status of character.statusManager.statuses.values()) {
        if (status.definition.polarity === 'positive') count += 1;
    }
    return count;
}

function negativeCount(character: Character): number {
    let count = 0;
    for (const status of character.statusManager.statuses.values()) {
        if (status.definition.polarity === 'negative') count += 1;
    }
    return count;
}

function lowestHp(side: Character[], count = 1): Character[] {
    return [...side]
        .sort((left, right) => left.stats.hp - right.stats.hp)
        .slice(0, count);
}

function threatScore(character: Character): number {
    return character.getStat('attack') + character.getStat('magic');
}

/**
 * Pure expected mitigated damage of a basic attack or skill against one target.
 * Uses the exact same DamageComposer + defence layers + kindMultiplier as combat.
 */
export function expectedDamageAgainst(
    actor: Character,
    target: Character,
    spec?: SkillSpec,
): number {
    const rawComponents = spec ?
        (spec.damageFor ? spec.damageFor(actor) : spec.damage) :
        attackComponentsOf(actor);
    if (!rawComponents || rawComponents.length === 0) return 0;

    const components = rawComponents.map((component) => ({
        ...component,
        kind: component.kind ?? kindOfElement(component.element),
    }));
    const result = DamageComposer.resolveKinds(
        components,
        defenceLayersOf(target),
        kindMultiplierFor(target, actor),
    );
    const rawDamage = Math.max(0, result.total);
    // Basic attacks & on-hit skills roll precision and evasion; spells always hit.
    const usesHitRoll = !spec || Boolean(spec.onHit);
    if (!usesHitRoll) return rawDamage;
    const accuracy = Math.max(0, Math.min(100, actor.getStat('accuracy')));
    const evasion = Math.max(0, Math.min(100, target.getStat('evasion')));
    const hitProbability = (accuracy / 100) * (1 - evasion / 100);
    return rawDamage * hitProbability;
}

/**
 * Scores hitting `target` with `spec` (or basic attack): mitigated damage plus
 * a 40% execute bonus when the hit finishes off the target.
 */
function targetMatchupScore(actor: Character, target: Character, spec?: SkillSpec): number {
    const dmg = expectedDamageAgainst(actor, target, spec);
    if (dmg <= 0) return 0;
    const lethalBonus = dmg >= target.stats.hp ? dmg * 0.4 : 0;
    // Slight preference for finishing wounded targets on ties.
    const missingRatio = target.stats.totalHp > 0 ?
        (1 - target.stats.hp / target.stats.totalHp) * 0.15 * dmg :
        0;
    return dmg + lethalBonus + missingRatio;
}

/** A rough damage estimate for one skill against the reachable enemy pool. */
export function estimateSkillDamage(
    spec: SkillSpec,
    actor: Character,
    enemies: Character[] = [],
): number {
    const alive = living(enemies);
    if (alive.length === 0) {
        const raw = spec.damageFor ? spec.damageFor(actor) : spec.damage;
        if (!raw) return 0;
        return raw.reduce((total, component) => total + Math.max(0, component.amount), 0);
    }
    const rows = rowEntriesOf(alive);
    const inRange = reachableTargets(effectiveSkillRangeOf(spec, actor), rows);
    const pool = inRange.length > 0 ? inRange : alive;

    if (spec.targeting === 'ALL_ENEMIES') {
        return alive.reduce((sum, enemy) => sum + targetMatchupScore(actor, enemy, spec), 0);
    }
    if (spec.pierceLine) {
        let best = 0;
        for (const primary of pool) {
            const line = pierceLineTargets(primary.id, rows);
            const sum = line.reduce((acc, target) => acc + targetMatchupScore(actor, target, spec), 0);
            if (sum > best) best = sum;
        }
        return best;
    }
    const count = Math.max(1, spec.numberOfTargets ?? 1);
    const ranked = pool
        .map((enemy) => targetMatchupScore(actor, enemy, spec))
        .sort((a, b) => b - a);
    return ranked.slice(0, count).reduce((sum, score) => sum + score, 0);
}

function skillScore(
    spec: SkillSpec,
    behavior: BehaviorId,
    actor: Character,
    enemies: Character[],
): number {
    const own = tagsOf(spec, actor);
    switch (behavior) {
    case 'healer':
        return (spec.heal ?? 0) + (spec.healFor ? 35 : 0) + (spec.barrier ?? 0) + (spec.barrierSelf ?? 0);
    case 'shield':
        return (spec.barrier ?? 0) + (spec.barrierSelf ?? 0);
    case 'debuff':
        return (spec.statusOnTargets ? 1 : 0) + (spec.statusesOnTargets?.length ?? 0);
    case 'buff':
    case 'self_setup':
        return (spec.statusOnSelf ? 1 : 0) + (spec.statusesOnTargets?.length ?? 0);
    case 'damage_physical':
    case 'damage_magical':
    case 'damage_best':
        return estimateSkillDamage(spec, actor, enemies);
    default:
        return own.length;
    }
}

function bestBasicAttackTarget(actor: Character, enemies: Character[]): Character | undefined {
    const alive = living(enemies);
    if (alive.length === 0) return undefined;
    const inRange = reachableTargets(effectiveRangeOf(actor), rowEntriesOf(alive));
    const pool = inRange.length > 0 ? inRange : alive;
    return [...pool].sort(
        (left, right) => targetMatchupScore(actor, right) - targetMatchupScore(actor, left),
    )[0];
}

function targetFor(
    behavior: BehaviorId,
    spec: SkillSpec,
    actor: Character,
    allies: Character[],
    enemies: Character[],
): string[] | undefined {
    const definition = BEHAVIORS[behavior];
    const count = Math.max(1, spec.numberOfTargets ?? 1);
    const pick = (side: Character[]): Character[] => lowestHp(side, count);

    switch (spec.targeting) {
    case 'SELF':
        return [actor.id];
    case 'ALL_ALLIES':
        return living(allies).map((entry) => entry.id);
    case 'ALL_ENEMIES':
        return living(enemies).map((entry) => entry.id);
    case 'ENEMY': {
        const alive = living(enemies);
        if (alive.length === 0) return undefined;
        const rows = rowEntriesOf(alive);
        const inRange = reachableTargets(effectiveSkillRangeOf(spec, actor), rows);
        const pool = inRange.length > 0 ? inRange : alive;

        if (spec.pierceLine) {
            let bestPrimary = pool[0];
            let bestScore = -1;
            for (const primary of pool) {
                const line = pierceLineTargets(primary.id, rows);
                const sum = line.reduce((acc, target) => acc + targetMatchupScore(actor, target, spec), 0);
                if (sum > bestScore) {
                    bestScore = sum;
                    bestPrimary = primary;
                }
            }
            return pierceLineTargets(bestPrimary.id, rows).map((entry) => entry.id);
        }

        if (definition.target === 'enemy_best_damage') {
            return [...pool]
                .sort((left, right) => targetMatchupScore(actor, right, spec) - targetMatchupScore(actor, left, spec))
                .slice(0, count)
                .map((entry) => entry.id);
        }
        if (definition.target === 'enemy_lowest_def') {
            return [...pool]
                .sort((left, right) => left.getStat('defence') - right.getStat('defence'))
                .slice(0, count)
                .map((entry) => entry.id);
        }
        if (definition.target === 'enemy_lowest_mdef') {
            return [...pool]
                .sort((left, right) => left.getStat('magicDefence') - right.getStat('magicDefence'))
                .slice(0, count)
                .map((entry) => entry.id);
        }
        if (definition.target === 'enemy_missing_debuff') {
            const unDebuffed = pool.filter((entry) => negativeCount(entry) === 0);
            const candidates = unDebuffed.length > 0 ? unDebuffed : pool;
            return [...candidates]
                .sort((left, right) => threatScore(right) - threatScore(left))
                .slice(0, count)
                .map((entry) => entry.id);
        }
        if (definition.target === 'enemy_threat') {
            return [...pool]
                .sort((left, right) => threatScore(right) - threatScore(left))
                .slice(0, count)
                .map((entry) => entry.id);
        }
        return pick(pool).map((entry) => entry.id);
    }
    case 'ALLY': {
        const alive = living(allies);
        if (alive.length === 0) return undefined;
        switch (definition.target) {
        case 'ally_missing_buff':
            return pick(alive.filter((entry) => positiveCount(entry) === 0)).map((entry) => entry.id);
        case 'ally_with_debuff':
            return pick(alive.filter((entry) => negativeCount(entry) > 0)).map((entry) => entry.id);
        default:
            return pick(alive).map((entry) => entry.id);
        }
    }
    case 'ANY': {
        if (definition.target.startsWith('ally')) {
            const alive = living(allies);
            if (definition.target === 'ally_with_debuff') {
                return pick(alive.filter((entry) => negativeCount(entry) > 0)).map((entry) => entry.id);
            }
            return pick(alive).map((entry) => entry.id);
        }
        const alive = living(enemies);
        const inRange = reachableTargets(effectiveSkillRangeOf(spec, actor), rowEntriesOf(alive));
        const pool = inRange.length > 0 ? inRange : alive;
        return [...pool]
            .sort((left, right) => targetMatchupScore(actor, right, spec) - targetMatchupScore(actor, left, spec))
            .slice(0, count)
            .map((entry) => entry.id);
    }
    default:
        return undefined;
    }
}

function behaviorViable(
    behavior: BehaviorId,
    actor: Character,
    allies: Character[],
    enemies: Character[],
): boolean {
    const definition = BEHAVIORS[behavior];
    if (behavior === 'self_setup' || behavior === 'tank') {
        // Buff/stance once until it wears off instead of looping buffs every turn.
        return actor.stats.hp > 0 && positiveCount(actor) === 0;
    }
    if (behavior === 'protect') {
        // Cover only makes sense when there is another living ally to protect.
        return living(allies).length > 1 && positiveCount(actor) === 0;
    }
    if (definition.target === 'self') {
        return actor.stats.hp > 0;
    }
    if (definition.target === 'ally_lowest') {
        const hurt = living(allies).some((ally) => ally.stats.hp < ally.stats.totalHp * 0.85);
        if (behavior === 'healer') return hurt;
        return living(allies).length > 0;
    }
    if (definition.target === 'ally_missing_buff') {
        return living(allies).some((ally) => positiveCount(ally) === 0);
    }
    if (definition.target === 'ally_with_debuff') {
        return living(allies).some((ally) => negativeCount(ally) > 0);
    }
    if (definition.target === 'enemy_missing_debuff') {
        return living(enemies).some((enemy) => negativeCount(enemy) === 0);
    }
    return living(enemies).length > 0;
}

/**
 * First usable behavior wins. Evaluates real mitigated damage against reachable
 * enemies so physical snipers hunt low-DEF mages and mages cast spells at
 * low-M.DEF tanks.
 */
export function selectBehaviorAction(
    profile: BehaviorProfile,
    actor: Character,
    allies: Character[],
    enemies: Character[],
    skills: SkillSpec[],
): BehaviorAction | undefined {
    if (actor.stats.hp <= 0) return undefined;
    const activeSkills = skills.filter((spec) => !spec.passive);
    const basicTarget = bestBasicAttackTarget(actor, enemies);
    const basicScore = basicTarget ? targetMatchupScore(actor, basicTarget) : 0;

    for (const behavior of profile.behaviors) {
        const definition = BEHAVIORS[behavior];
        if (!definition) continue;
        if (!behaviorViable(behavior, actor, allies, enemies)) continue;

        const required = definition.requiresAnyTags ?? definition.skillTags;
        if (!activeSkills.some((spec) => hasAnyTag(spec, required, actor))) continue;
        if (!activeSkills.some((spec) => hasAnyTag(spec, definition.skillTags, actor))) continue;

        const candidates = activeSkills
            .filter((spec) => hasAnyTag(spec, definition.skillTags, actor))
            .map((spec) => ({ spec, score: skillScore(spec, behavior, actor, enemies) }))
            .sort((left, right) => right.score - left.score);

        for (const candidate of candidates) {
            // For damage behaviors, don't burn mana on a skill that deals less than a basic attack.
            if (
                (behavior === 'damage_physical' || behavior === 'damage_magical' || behavior === 'damage_best') &&
                candidate.score < basicScore &&
                basicTarget
            ) {
                continue;
            }
            const targetIds = targetFor(behavior, candidate.spec, actor, allies, enemies);
            if (!targetIds || targetIds.length === 0) continue;

            // High-recoil skills (like Derribo) are tactical finishers/openers, not spammable:
            // skip if paying the recoil would drop the user below 50% HP unless it secures a kill.
            if (candidate.spec.hpCostPercent && candidate.spec.hpCostPercent >= 20) {
                const hpCost = Math.max(1, Math.round((candidate.spec.hpCostPercent / 100) * actor.stats.totalHp));
                const hpAfterRecoil = actor.stats.hp - hpCost;
                const primaryTarget = enemies.find((enemy) => enemy.id === targetIds[0]);
                const lethal = primaryTarget ?
                    expectedDamageAgainst(actor, primaryTarget, candidate.spec) >= primaryTarget.stats.hp :
                    false;
                if (hpAfterRecoil < actor.stats.totalHp * 0.5 && !lethal) {
                    continue;
                }
            }

            return { kind: 'skill', behavior, spec: candidate.spec, targetIds };
        }
    }

    return basicTarget ? { kind: 'attack', targetId: basicTarget.id } : undefined;
}
