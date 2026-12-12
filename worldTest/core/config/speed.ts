import type { Character } from '../../../src';

// Fixed values of the speed system. One stat drives both the turn order
// of the turn-based combat and the attack frequency of the interval
// battle, so there is never a second number to keep in sync.
// Explicit Speed -> Attack Interval table (ticks between actions).
// Read top-to-bottom: the first row whose `minSpeed <= speed` wins.
// - 24..20 : slowest enemies & speed-crippled targets (e.g. Foot Shot -80%)
// - 19..13 : early/mid-game jobs (Lv.1..Lv.40)
// - 12     : exact midpoint (speed ~50, half of DEFAULT_MAX.speed = 100)
// - 11..3  : mid-to-endgame fast builds up to peak unbuffed speed
// - 2..1   : max speed + status buffs (Haste / stacked speed gear)
export const SPEED_INTERVAL_TABLE: ReadonlyArray<{ minSpeed: number; interval: number }> = [
    { minSpeed: 250, interval: 1 },  // Extreme ceiling (max speed + stacked buffs)
    { minSpeed: 200, interval: 2 },  // Max speed + status buffs (Haste)
    { minSpeed: 170, interval: 3 },  // Peak endgame speed build
    { minSpeed: 145, interval: 4 },
    { minSpeed: 125, interval: 5 },
    { minSpeed: 110, interval: 6 },
    { minSpeed: 95,  interval: 7 },  // Lv.100 fast job + gear
    { minSpeed: 85,  interval: 8 },  // Lv.100 Archer (~92)
    { minSpeed: 75,  interval: 9 },
    { minSpeed: 65,  interval: 10 }, // Lv.100 Mage (~74)
    { minSpeed: 55,  interval: 11 }, // Lv.100 Soldier (~59)
    { minSpeed: 45,  interval: 12 }, // Midpoint: half of DEFAULT_MAX.speed (50)
    { minSpeed: 35,  interval: 13 },
    { minSpeed: 29,  interval: 14 }, // Lv.20 Archer (~32)
    { minSpeed: 24,  interval: 15 }, // Lv.20 Mage (~25)
    { minSpeed: 20,  interval: 16 }, // Lv.5 Archer (~20), Lv.20 Soldier (~20)
    { minSpeed: 17,  interval: 17 },
    { minSpeed: 14,  interval: 18 }, // Lv.5 Mage (~16)
    { minSpeed: 10,  interval: 19 }, // Lv.1..5 Soldier (~11-13)
    { minSpeed: 7,   interval: 20 }, // Very slow enemies
    { minSpeed: 4,   interval: 22 }, // Boar / Goblin / Farmer
    { minSpeed: 0,   interval: 24 }, // Slowest enemies & Foot Shot debuffed
];

export const SPEED = {
    maxInterval: 24,
    minInterval: 1,
} as const;

/**
 * The attack interval a fighter gets from its speed in the interval
 * battle: lower interval = acts more frequently.
 */
export function intervalFromSpeed(speed: number): number {
    const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
    for (const row of SPEED_INTERVAL_TABLE) {
        if (safeSpeed >= row.minSpeed) return row.interval;
    }
    return SPEED.maxInterval;
}

/**
 * Turn order comparator: higher speed acts first; ties break by name so
 * the order is deterministic. Skill/item priority is layered on top by
 * the combat (not implemented yet).
 */
export function compareBySpeed(a: Character, b: Character): number {
    return b.getStat('speed') - a.getStat('speed') || a.name.localeCompare(b.name);
}
