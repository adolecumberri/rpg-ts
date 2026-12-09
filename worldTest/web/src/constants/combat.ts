import type { StatKey } from './stats';

/** Units per row, front row first. */
export type Formation = readonly number[];

/** Central animation tuning and timing budgets for combat. */
export const COMBAT_ANIMATION_TIMING = {
    idleFrameMs: 320,
    mageIdleFrameMs: 300,
    attackFrameMs: 240,
    effectFrameMs: 160,
    minActionWaitMs: 500,
    maxActionWaitMs: 1700,
    afterManualMs: 850,
} as const;

/** Largest hand-designed formation per side (13+ uses squad list layout). */
export const MAX_FORMATION_SIZE = 12;

/** Total combatants threshold below which the JRPG tactical arena is used. */
export const SMALL_BATTLE_LIMIT = 12;

/** Turn order strip limits. */
export const COMBAT_TURN_PREVIEW_LENGTH = 10;
export const COMBAT_ORDER_CHIPS_MAX = 5;
export const COMBAT_FLOATING_MAX = 40;
export const COMBAT_STATUS_CHIPS_MAX = 6;

/** Design-pixel geometry for the 320x400 JRPG tactical arena. */
export const COMBAT_ARENA_GEOMETRY = {
    groundTop: 152,
    groundBottom: 304,
    centerX: 160,
    centerGap: 24,
    rowGap: 44,
    spriteBox: 32,
    laneMinPitch: 22,
    laneMaxPitch: 42,
    floorMargin: 4,
    minGroundSpan: 40,
} as const;

/** Count-driven battlefield formations (rows, front row first). */
export const COMBAT_FORMATIONS: Readonly<Record<number, Formation>> = {
    1: [1],
    2: [2],
    3: [1, 2],
    4: [2, 2],
    5: [3, 2],
    6: [3, 3],
    7: [4, 3],
    8: [4, 4],
    9: [3, 3, 3],
    10: [4, 3, 3],
    11: [4, 4, 3],
    12: [4, 4, 4],
};

/** Ordered stats shown inside the in-battle Party inspector sheet. */
export const COMBAT_PARTY_STAT_ORDER: readonly StatKey[] = [
    'attack',
    'magic',
    'defence',
    'magicDefence',
    'speed',
    'critChance',
    'critMultiplier',
];

/** CSS custom property color mapping for floating damage kinds. */
export const COMBAT_DAMAGE_COLOR_VAR: Readonly<Record<string, string>> = {
    physical: 'var(--dmg-physical)',
    pierce: 'var(--dmg-pierce)',
    blunt: 'var(--dmg-blunt)',
    fire: 'var(--dmg-fire)',
    ice: 'var(--dmg-ice)',
    lightning: 'var(--dmg-lightning)',
    poison: 'var(--dmg-poison)',
    arcane: 'var(--dmg-arcane)',
    true: 'var(--dmg-true)',
    heal: 'var(--heal)',
    barrier: 'var(--barrier-bar)',
};

export const COMBAT_GLYPHS = {
    heal: '✚',
    barrier: '▣',
} as const;

export const COMBAT_OUTCOME_TITLE = {
    won: 'VICTORY!',
    lost: 'DEFEAT',
    fled: 'RETREAT',
} as const;
