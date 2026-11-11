import type { GrowthProfile, StatBlock } from '../config/growth';

// The creatures the character generator can build. Each one declares
// its complete level-1 base stats and, optionally, its own growth
// ratios. Without them, the default growth applies (60% of the
// generic maximums). Unlike jobs — whose level-1 values are their
// statBonuses over the common base — a creature's base is the whole
// story. Content references creatures ONLY through the CREATURES
// constant (CREATURES.goblin).

export type CreatureDefinition = {
    id: string;
    name: string;
    icon: string;
    base: StatBlock;
    growth?: GrowthProfile;
    // Elemental multipliers carried by every character of this species.
    affinities?: Partial<Record<string, number>>;
};

export const CREATURES = {
    goblin: {
        id: 'goblin',
        name: 'Goblin',
        icon: '👺',
        base: { hp: 10, totalHp: 10, attack: 2, defence: 0, magicDefence: 0, speed: 5 },
        // Goblins scale attack and speed, but stay small and dumb.
        growth: { hp: 0.5, totalHp: 0.5, attack: 0.8, defence: 0.5, magicDefence: 0.3, magic: 0.2, speed: 0.8 },
    },
    farmer: {
        id: 'farmer',
        name: 'Farmer',
        icon: '🌾',
        base: { hp: 14, totalHp: 14, attack: 4, defence: 1, magicDefence: 0, speed: 6 },
        growth: { hp: 0.6, totalHp: 0.6, attack: 0.7, defence: 0.8, magicDefence: 0.4, magic: 0.2, speed: 0.7 },
    },
    // The dev training dummy: a damage sponge that never fights back
    // and never grows (every ratio 0).
    dummy: {
        id: 'dummy',
        name: 'Training Dummy',
        icon: '🎯',
        base: { hp: 1000, totalHp: 1000, attack: 0, defence: 0, magicDefence: 0, speed: 1 },
        growth: {
            hp: 0,
            totalHp: 0,
            attack: 0,
            defence: 0,
            magicDefence: 0,
            magic: 0,
            speed: 0,
            critChance: 0,
            critMultiplier: 0,
        },
    },
    // The east field's game: tough, charging and territorial. The caza
    // menor hunts them in packs.
    boar: {
        id: 'boar',
        name: 'Boar',
        icon: '🐗',
        base: { hp: 60, totalHp: 60, attack: 12, defence: 2, magicDefence: 0, speed: 5 },
        growth: { hp: 0.7, totalHp: 0.7, attack: 0.9, defence: 0.6, magicDefence: 0.3, magic: 0.1, speed: 0.6 },
    },
    // The caza menor's cows: the same numbers as the boar, a new skin
    // (the sprite role 'cow' follows the species id).
    cow: {
        id: 'cow',
        name: 'Cow',
        icon: '🐄',
        base: { hp: 60, totalHp: 60, attack: 12, defence: 2, magicDefence: 0, speed: 5 },
        growth: { hp: 0.7, totalHp: 0.7, attack: 0.9, defence: 0.6, magicDefence: 0.3, magic: 0.1, speed: 0.6 },
    },
    // The doomed hunt: the spectral boar is a fight the recruits are
    // NOT meant to win — its numbers overwhelm a fresh squad, so the
    // correct call is to retreat (or never engage).
    spectral_boar: {
        id: 'spectral_boar',
        name: 'Spectral Boar',
        icon: '👻',
        base: { hp: 1500, totalHp: 1500, attack: 90, defence: 15, magicDefence: 15, speed: 3 },
        growth: { hp: 0.3, totalHp: 0.3, attack: 0.4, defence: 0.3, magicDefence: 0.3, magic: 0.3, speed: 0.2 },
    },
} as const satisfies Record<string, CreatureDefinition>;
