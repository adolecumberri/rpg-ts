import type { Character } from '../../../src';
import { DAMAGE_TYPES, kindOfElement } from '../constants/damage';
import type { SkillSpec, SkillTag } from '../skills';
import { BEHAVIOR_PROFILES } from './behaviors';

export type CharacterAiProfile = {
    id: string;
    role: 'brute' | 'archer' | 'mage' | 'hexer' | 'guardian' | 'healer' | string;
    // Ordered behaviors (see core/combat/behaviors).
    behaviors?: string[];
    // Tag -> weight. Higher means the character prefers those actions.
    weights: Record<string, number>;
};

/** What a skill does, when the authored spec does not tag it explicitly. */
export function inferSkillTags(spec: SkillSpec, actor?: Character): SkillTag[] {
    const tags: SkillTag[] = [];
    const add = (tag: SkillTag) => {
        if (tags.indexOf(tag) === -1) tags.push(tag);
    };
    const damageList = spec.damage ?? (spec.damageFor && actor ? spec.damageFor(actor) : undefined);
    if (damageList && damageList.length > 0) {
        add('damage');
        for (const component of damageList) {
            const kind = component.kind ?? kindOfElement(component.element);
            if (kind === DAMAGE_TYPES.PHYSICAL) add('damage_physical');
            else if (kind === DAMAGE_TYPES.MAGICAL) add('damage_magical');
        }
    } else if (spec.damage || spec.damageFor) {
        add('damage');
    }
    if (spec.heal || spec.healFor) {
        add('heal'); add('support');
    }
    if (spec.statusOnTargets) {
        add(spec.statusOnTargets.polarity === 'negative' ? 'debuff' : 'buff');
    }
    for (const status of spec.statusesOnTargets ?? []) {
        add(status.polarity === 'negative' ? 'debuff' : 'buff');
    }
    if (spec.statusOnSelf) {
        add('buff'); add('support');
    }
    if (spec.barrier || spec.barrierSelf) {
        add('barrier'); add('tank'); add('support');
    }
    if (spec.cover) {
        add('cover'); add('tank'); add('support');
    }
    if (spec.dispel) {
        add('cleanse'); add('support');
    }
    if (spec.disarmWeapon) add('control');
    return tags;
}

function tagsOf(spec: SkillSpec): SkillTag[] {
    return spec.tags && spec.tags.length > 0 ? spec.tags : inferSkillTags(spec);
}

function hasNegativeStatus(character: Character): boolean {
    for (const status of character.statusManager.statuses.values()) {
        if (status.definition.polarity === 'negative') return true;
    }
    return false;
}

/**
 * First AI layer: reorder the available skills by what the character is
 * FOR (tags) plus the current battle situation. The existing auto planner
 * then consumes this order, so cooldowns/patience stay in one place.
 *
 * Second layer (who to hit) is still the skill's auto target policy; the
 * ranking gives situational bonuses when the best target is obvious.
 */
export function rankSkillsForAi(
    profile: CharacterAiProfile,
    skills: SkillSpec[],
    allies: Character[],
    enemies: Character[],
): SkillSpec[] {
    const score = (spec: SkillSpec): number => {
        const tags = tagsOf(spec);
        let value = 0;
        for (const tag of tags) value += profile.weights[tag] ?? 0;

        if (tags.indexOf('heal') !== -1 && allies.some((ally) => ally.stats.hp < ally.stats.totalHp * 0.5)) {
            value += 8;
        }
        if (tags.indexOf('debuff') !== -1 && enemies.some((enemy) => !hasNegativeStatus(enemy))) {
            value += 6;
        }
        if (tags.indexOf('buff') !== -1 && allies.some((ally) => ally.statusManager.statuses.size === 0)) {
            value += 4;
        }
        if (tags.indexOf('execute') !== -1 && enemies.some((enemy) => enemy.stats.hp < enemy.stats.totalHp * 0.25)) {
            value += 10;
        }
        return value;
    };

    return [...skills]
        .map((spec, index) => ({ spec, index, score: score(spec) }))
        .sort((left, right) => right.score - left.score || left.index - right.index)
        .map((entry) => entry.spec);
}

// ---------------------------------------------------------------------------
// Authored baseline AI profiles that can be attached to any character.
// ---------------------------------------------------------------------------

export const BRUTE_AI: CharacterAiProfile = {
    id: 'brute',
    role: 'brute',
    behaviors: ['damage_physical', 'damage_best'],
    weights: { damage: 5, damage_physical: 6, execute: 3, control: 1 },
};

export const ARCHER_AI: CharacterAiProfile = {
    id: 'archer',
    role: 'archer',
    behaviors: BEHAVIOR_PROFILES.adc.behaviors,
    weights: { damage_physical: 7, damage: 5, execute: 4, buff: 2 },
};

export const MAGE_AI: CharacterAiProfile = {
    id: 'mage',
    role: 'mage',
    behaviors: BEHAVIOR_PROFILES.apc.behaviors,
    weights: { damage_magical: 7, damage: 5, execute: 4, buff: 2 },
};

export const HEXER_AI: CharacterAiProfile = {
    id: 'hexer',
    role: 'hexer',
    behaviors: ['debuff', 'damage_magical', 'damage_best'],
    weights: { debuff: 5, damage_magical: 4, control: 3, damage: 1 },
};

export const HEALER_AI: CharacterAiProfile = {
    id: 'healer',
    role: 'healer',
    behaviors: ['healer', 'cleanse', 'buff', 'damage_magical', 'damage_best'],
    weights: { heal: 6, cleanse: 4, buff: 2, damage_magical: 2, damage: 1 },
};

export const GUARDIAN_AI: CharacterAiProfile = {
    id: 'guardian',
    role: 'guardian',
    behaviors: ['protect', 'tank', 'damage_physical', 'damage_best'],
    weights: { tank: 5, buff: 4, heal: 2, damage_physical: 2, damage: 1 },
};

export const AI_PROFILES: Record<string, CharacterAiProfile> = {
    brute: BRUTE_AI,
    archer: ARCHER_AI,
    mage: MAGE_AI,
    hexer: HEXER_AI,
    guardian: GUARDIAN_AI,
    healer: HEALER_AI,
};
