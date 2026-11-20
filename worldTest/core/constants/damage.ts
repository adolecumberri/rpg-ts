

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
    // Multiplicative defence formula: incoming damage of a kind is
    // multiplied by constant / (constant + defence stat). 50 defence
    // halves the damage, and the planned level-100 cap of 80 defence
    // would reduce it to ~38%. Affinities apply on top, and true damage
    // skips the formula entirely.
    constant: 50,
} as const;
