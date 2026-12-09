

export const DAMAGE_TYPES = {
    PHYSICAL: 'physical',
    MAGICAL: 'magical',
    TRUE: 'true',
} as const;

export type DamageKind = typeof DAMAGE_TYPES[keyof typeof DAMAGE_TYPES];

export const PHYSICAL_ELEMENTS = {
    NORMAL: 'physical',
    PIERCE: 'pierce',
    BLUNT: 'blunt',
} as const;

export const MAGICAL_ELEMENTS = {
    NORMAL: 'arcane',
    FIRE: 'fire',
    ICE: 'ice',
} as const;


export const ELEMENT_KINDS: Record<string, DamageKind> = {
    [PHYSICAL_ELEMENTS.NORMAL]: DAMAGE_TYPES.PHYSICAL,
    [PHYSICAL_ELEMENTS.PIERCE]: DAMAGE_TYPES.PHYSICAL,
    [PHYSICAL_ELEMENTS.BLUNT]: DAMAGE_TYPES.PHYSICAL,
    [MAGICAL_ELEMENTS.NORMAL]: DAMAGE_TYPES.MAGICAL,
    [MAGICAL_ELEMENTS.FIRE]: DAMAGE_TYPES.MAGICAL,
    [MAGICAL_ELEMENTS.ICE]: DAMAGE_TYPES.MAGICAL,
    [DAMAGE_TYPES.TRUE]: DAMAGE_TYPES.TRUE,
};

export function kindOfElement(element: string): DamageKind {
    return ELEMENT_KINDS[element] ?? DAMAGE_TYPES.MAGICAL;
}

export const CRIT_DEFAULTS = {
    // Crits multiply the component damage by this value.
    multiplier: 2,
    // Base crit chance percent. The actual roll reads the character's
    // critChance stat (seeded from this default).
    chancePercent: 10,
} as const;

export const MITIGATION = {
    // Curved percentage mitigation up to a hard cap at 300 DEF / M.DEF:
    //   reduction = maxReduction * (min(stat, maxStat) / maxStat)^exponent
    //   multiplier = 1 - reduction
    // At 300 DEF/M.DEF: 95% reduction (takes 5% damage).
    maxStat: 300,
    maxReduction: 0.95,
    exponent: 0.75,
} as const;

export const LEVEL_GAP = {
    // ±4% damage per level difference (attacker - defender), clamped cleanly
    // so equal levels stay 1.00x while large level gaps stay decisive.
    perLevel: 0.04,
    minMultiplier: 0.35,
    maxMultiplier: 2.2,
} as const;

/** Fraction of incoming damage that passes through a DEF or M.DEF stat (0.05..1). */
export function defenceMultiplierForStat(stat: number): number {
    const clamped = Math.min(MITIGATION.maxStat, Math.max(0, stat));
    const ratio = clamped / MITIGATION.maxStat;
    const reduction = MITIGATION.maxReduction * Math.pow(ratio, MITIGATION.exponent);
    return Math.max(1 - MITIGATION.maxReduction, 1 - reduction);
}

/** Damage multiplier from attacker vs defender level difference (0.35..2.20). */
export function levelGapMultiplier(attackerLevel: number, defenderLevel: number): number {
    const diff = attackerLevel - defenderLevel;
    const raw = 1 + diff * LEVEL_GAP.perLevel;
    return Math.min(LEVEL_GAP.maxMultiplier, Math.max(LEVEL_GAP.minMultiplier, raw));
}
