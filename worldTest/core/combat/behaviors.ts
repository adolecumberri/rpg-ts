import type { SkillTag } from '../skills';

/**
 * Atomic AI behaviors. A behavior is an INTENT: it says which skill tags
 * it looks for, who it wants to affect, and when it is relevant. It never
 * names a concrete skill or character class.
 */
export type BehaviorId =
    | 'tank'
    | 'self_setup'
    | 'buff'
    | 'debuff'
    | 'healer'
    | 'damage_physical'
    | 'damage_magical'
    | 'damage_best'
    | 'protect'
    | 'shield'
    | 'cleanse'
    | 'support';

export type BehaviorTarget =
    | 'self'
    | 'ally_lowest'
    | 'ally_missing_buff'
    | 'ally_with_debuff'
    | 'enemy_missing_debuff'
    | 'enemy_lowest'
    | 'enemy_best_damage'
    | 'enemy_lowest_def'
    | 'enemy_lowest_mdef'
    | 'enemy_threat';

export type BehaviorDefinition = {
    id: BehaviorId;
    label: string;
    description: string;
    // Candidate skills must have at least one of these tags.
    skillTags: SkillTag[];
    // The behavior is skipped when the character has no skill with ANY
    // of these tags (defaults to skillTags).
    requiresAnyTags?: SkillTag[];
    target: BehaviorTarget;
};

export const BEHAVIORS: Record<BehaviorId, BehaviorDefinition> = {
    tank: {
        id: 'tank',
        label: 'Tank',
        description: 'Taunt, cover or defensive barrier.',
        skillTags: ['taunt', 'cover', 'barrier', 'tank'],
        requiresAnyTags: ['taunt', 'cover', 'barrier'],
        target: 'self',
    },
    self_setup: {
        id: 'self_setup',
        label: 'Self setup',
        description: 'Buffs/defensive setup on the caster.',
        skillTags: ['buff'],
        requiresAnyTags: ['buff'],
        target: 'self',
    },
    buff: {
        id: 'buff',
        label: 'Buff',
        description: 'Buff an ally who lacks it.',
        skillTags: ['buff'],
        requiresAnyTags: ['buff'],
        target: 'ally_missing_buff',
    },
    debuff: {
        id: 'debuff',
        label: 'Debuff',
        description: 'Apply a missing debuff to an enemy.',
        skillTags: ['debuff'],
        requiresAnyTags: ['debuff'],
        target: 'enemy_missing_debuff',
    },
    healer: {
        id: 'healer',
        label: 'Healer',
        description: 'Heal, regenerate or shield the weakest ally.',
        skillTags: ['heal', 'regen', 'barrier'],
        requiresAnyTags: ['heal', 'regen', 'barrier'],
        target: 'ally_lowest',
    },
    damage_physical: {
        id: 'damage_physical',
        label: 'Physical damage',
        description: 'Physical damage skills focused on the highest-damage reachable target.',
        skillTags: ['damage_physical', 'damage'],
        requiresAnyTags: ['damage_physical'],
        target: 'enemy_best_damage',
    },
    damage_magical: {
        id: 'damage_magical',
        label: 'Magical damage',
        description: 'Magical damage skills focused on low-M.DEF / highest-damage targets.',
        skillTags: ['damage_magical', 'damage'],
        requiresAnyTags: ['damage_magical'],
        target: 'enemy_best_damage',
    },
    damage_best: {
        id: 'damage_best',
        label: 'Best damage',
        description: 'Highest expected mitigated damage of either kind.',
        skillTags: ['damage', 'damage_physical', 'damage_magical'],
        requiresAnyTags: ['damage', 'damage_physical', 'damage_magical'],
        target: 'enemy_best_damage',
    },
    protect: {
        id: 'protect',
        label: 'Protect',
        description: 'Cover or taunt to protect an ally.',
        skillTags: ['cover', 'taunt'],
        requiresAnyTags: ['cover', 'taunt'],
        target: 'ally_lowest',
    },
    shield: {
        id: 'shield',
        label: 'Shield',
        description: 'Barrier an ally without one.',
        skillTags: ['barrier'],
        requiresAnyTags: ['barrier'],
        target: 'ally_lowest',
    },
    cleanse: {
        id: 'cleanse',
        label: 'Cleanse',
        description: 'Remove a debuff from an ally.',
        skillTags: ['cleanse'],
        requiresAnyTags: ['cleanse'],
        target: 'ally_with_debuff',
    },
    support: {
        id: 'support',
        label: 'Support fallback',
        description: 'Any helpful skill, used only as a fallback.',
        skillTags: ['support'],
        requiresAnyTags: ['support'],
        target: 'ally_lowest',
    },
};

/**
 * Profiles are ORDERED behavior lists: the first behavior with a usable
 * skill wins. `damage_best` is the normal closing fallback.
 */
export type BehaviorProfile = {
    id: string;
    label: string;
    behaviors: BehaviorId[];
};

export const BEHAVIOR_PROFILES: Record<string, BehaviorProfile> = {
    healer_support: {
        id: 'healer_support',
        label: 'Healer support',
        behaviors: ['healer', 'buff', 'damage_best'],
    },
    offensive_support: {
        id: 'offensive_support',
        label: 'Offensive support',
        behaviors: ['debuff', 'damage_best'],
    },
    adc: {
        id: 'adc',
        label: 'ADC',
        behaviors: ['damage_physical', 'damage_best'],
    },
    apc: {
        id: 'apc',
        label: 'APC',
        behaviors: ['damage_magical', 'damage_best'],
    },
    tank: {
        id: 'tank',
        label: 'Tank',
        behaviors: ['tank', 'damage_best'],
    },
    controller: {
        id: 'controller',
        label: 'Controller',
        behaviors: ['debuff', 'buff', 'damage_best'],
    },
    paladin_support: {
        id: 'paladin_support',
        label: 'Paladin support',
        behaviors: ['protect', 'shield', 'healer', 'buff', 'damage_best'],
    },
};
