const DEFAULT_STATS = {
    attack: 0,
    defence: 0,
    isAlive: 1,
    hp: 1,
    totalHp: 1,
    // Everyone is equally willing to be hit unless content says otherwise.
    taunt: 1,
    // Battle weariness starts at zero and grows with every attack.
    fatigue: 0,
    // Every attack lands unless fatigue lowers the accuracy.
    accuracy: 100,
    // Life-manipulation stats default to no effect until moved by
    // equipment, skills or statuses.
    lifestealPercent: 0,
    absorptionPercent: 0,
    regenPercent: 0,
    healingReductionPercent: 0,
    barrierGainReductionPercent: 0,
    // Enhanced combat stats used by the game layer. They live here so
    // every Stats instance is fully seeded by the library itself.
    magicDefence: 0,
    critChance: 10,
    critMultiplier: 2,
    speed: 5,
    magic: 0,
    rangeOf: 'short' as const,
    evasion: 0,
    // Mana starts empty outside fights; the battle engines fill it at
    // fight start and drain it back to zero afterwards.
    mana: 0,
    totalMana: 30,
    manaRegen: 0,
};

type ModificationTypes = 'BUFF_FIXED' | 'BUFF_PERCENTAGE' | 'DEBUFF_FIXED' | 'DEBUFF_PERCENTAGE';

// "tipo de modificacion", NO "tipo modificado."
const MODIFICATION_TYPES: { [key in ModificationTypes]: key } = {
    BUFF_FIXED: 'BUFF_FIXED',
    BUFF_PERCENTAGE: 'BUFF_PERCENTAGE',
    DEBUFF_FIXED: 'DEBUFF_FIXED',
    DEBUFF_PERCENTAGE: 'DEBUFF_PERCENTAGE',
} as const;


const DEFAULT_STAT_MODIFIERS: { [key in ModificationTypes]: number } = {
    [MODIFICATION_TYPES.BUFF_FIXED]: 0,
    [MODIFICATION_TYPES.BUFF_PERCENTAGE]: 0,
    [MODIFICATION_TYPES.DEBUFF_FIXED]: 0,
    [MODIFICATION_TYPES.DEBUFF_PERCENTAGE]: 0,
};

export {
    DEFAULT_STATS,
    MODIFICATION_TYPES,
    DEFAULT_STAT_MODIFIERS,
};
export type { ModificationTypes };
