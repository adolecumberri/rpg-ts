import type { Character } from '../../../src';
import '../constants/damage';
import type { SkillSpec, SkillTag } from '../skills';
import { inferSkillTags } from './combatAi';
import { BEHAVIORS } from './behaviors';
import type { BehaviorId, BehaviorProfile } from './behaviors';

// ---------------------------------------------------------------------------
// Behavior selector: turns a profile into ONE action. It is deliberately
// separate from cooldowns/chance/patience: the hybrid planner still owns
// those. This layer answers "what would this character WANT to do now?".
// ---------------------------------------------------------------------------

export type BehaviorAction =
    | { kind: 'skill'; behavior: BehaviorId; spec: SkillSpec; targetIds: string[] }
    | { kind: 'attack'; behavior?: BehaviorId; targetId: string };

function tagsOf(spec: SkillSpec): SkillTag[] {
    return spec.tags && spec.tags.length > 0 ? spec.tags : inferSkillTags(spec);
}

function hasAnyTag(spec: SkillSpec, tags: SkillTag[]): boolean {
    const own = tagsOf(spec);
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

/** A rough damage estimate: static components plus a stat-scaled floor. */
export function estimateSkillDamage(spec: SkillSpec, actor: Character): number {
    if (spec.damageFor) {
        return Math.max(1, actor.getStat('attack'), actor.getStat('magic'));
    }
    if (!spec.damage) return 0;
    return spec.damage.reduce((total, component) => total + Math.max(0, component.amount), 0);
}

function skillScore(spec: SkillSpec, behavior: BehaviorId, actor: Character): number {
    const own = tagsOf(spec);
    switch (behavior) {
        case 'healer':
            return (spec.heal ?? 0) + (spec.barrier ?? 0) + (spec.barrierSelf ?? 0);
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
            return estimateSkillDamage(spec, actor);
        default:
            return own.length;
    }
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
            if (definition.target === 'enemy_threat') {
                return [...alive]
                    .sort((left, right) => threatScore(right) - threatScore(left))
                    .slice(0, count)
                    .map((entry) => entry.id);
            }
            return pick(alive).map((entry) => entry.id);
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
        case 'ANY':
            return definition.target.startsWith('ally') ?
                pick(living(allies)).map((entry) => entry.id) :
                pick(living(enemies)).map((entry) => entry.id);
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
    if (definition.target === 'self') {
        return actor.stats.hp > 0;
    }
    if (definition.target === 'ally_lowest') {
        const hurt = living(allies).some((ally) => ally.stats.hp < ally.stats.totalHp);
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
 * First usable behavior wins. The caller supplies the affordable/usable
 * skills for this action; the selector does not handle cooldowns.
 */
export function selectBehaviorAction(
    profile: BehaviorProfile,
    actor: Character,
    allies: Character[],
    enemies: Character[],
    skills: SkillSpec[],
): BehaviorAction | undefined {
    if (actor.stats.hp <= 0) return undefined;

    for (const behavior of profile.behaviors) {
        const definition = BEHAVIORS[behavior];
        if (!definition) continue;
        if (!behaviorViable(behavior, actor, allies, enemies)) continue;

        const required = definition.requiresAnyTags ?? definition.skillTags;
        if (!skills.some((spec) => hasAnyTag(spec, required))) continue;
        if (!skills.some((spec) => hasAnyTag(spec, definition.skillTags))) continue;

        const candidates = skills
            .filter((spec) => hasAnyTag(spec, definition.skillTags))
            .map((spec) => ({ spec, score: skillScore(spec, behavior, actor) }))
            .sort((left, right) => right.score - left.score);

        for (const candidate of candidates) {
            const targetIds = targetFor(behavior, candidate.spec, actor, allies, enemies);
            if (targetIds && targetIds.length > 0) {
                return { kind: 'skill', behavior, spec: candidate.spec, targetIds };
            }
        }
    }

    const target = lowestHp(living(enemies), 1)[0];
    return target ? { kind: 'attack', targetId: target.id } : undefined;
}
