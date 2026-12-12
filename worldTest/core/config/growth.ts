import type { Character } from '../../../src';

// ---------------------------------------------------------------------------
// The growth system (deterministic): stats are a pure function of the
// character's level, its base values and its per-stat ratios.
//
//   stat(level) = base + (level − 1) × gain(stat)
//   gain(stat)  = DEFAULT_MAX[stat] × DEFAULT_GROWTH_RATE / LEVEL_CAP × ratio[stat]
//
// DEFAULT_MAX holds the theoretical absolute values a stat may reach.
// A leveling character gains 60% of that value spread over the levels
// (ratio 1 ≈ 60% of DEFAULT_MAX at the cap). Every job and every
// creature only alters the growth through its per-stat ratios
// (soldiers gain more hp/attack per level, less magic...). ITEMS stack
// on top through their own modifier sources, so they are never capped
// by this system.
//
// The level-1 base follows the same rule for everyone: DEFAULT_BASE is
// the common stats EVERY character starts with. A job's own base is
// its statBonuses, layered on top while the job is held; creatures and
// legacy fixtures declare their complete level-1 values instead. The
// growth profile itself only carries the per-stat RATIOS.
// ---------------------------------------------------------------------------

export const LEVEL_CAP = 100;

// Every stat the growth system may grow. Add a new stat here (and its
// generic base/max values below) and every profile can grow it.
export type StatKey =
    | 'hp'
    | 'totalHp'
    | 'attack'
    | 'defence'
    | 'magicDefence'
    | 'magic'
    | 'speed'
    | 'critChance'
    | 'critMultiplier'
    | 'accuracy'
    | 'evasion'
    | 'manaRegen';

export const STAT_KEYS: StatKey[] = [
    'hp',
    'totalHp',
    'attack',
    'defence',
    'magicDefence',
    'magic',
    'speed',
    'critChance',
    'critMultiplier',
    'accuracy',
    'evasion',
    'manaRegen',
];

// A block of stat values: profiles declare the stats they care about;
// the missing ones inherit the generic values.
export type StatBlock = Partial<Record<StatKey, number>>;

// The theoretical absolute values a stat may reach (the reference the
// per-level gains are computed from).
export const DEFAULT_MAX: Record<StatKey, number> = {
    hp: 800,
    totalHp: 800,
    attack: 200,
    defence: 100,
    magicDefence: 100,
    magic: 300,
    speed: 100,
    critChance: 10,
    critMultiplier: 2,
    accuracy: 0,
    evasion: 0,
    manaRegen: 0,
};

// The share of the theoretical maximums a leveling character gains in
// total (60%): the per-level gain is this share divided by LEVEL_CAP.
export const DEFAULT_GROWTH_RATE = 0.6;

// The common stats every character starts from at level 1. A job's
// own level-1 values live in its statBonuses (layered on top of these
// when the job is held); creatures and legacy fixtures declare their
// complete level-1 values instead.
export const DEFAULT_BASE: Record<StatKey, number> = {
    hp: 45,
    totalHp: 45,
    attack: 5,
    defence: 4,
    magicDefence: 4,
    magic: 5,
    speed: 10,
    critChance: 4,
    critMultiplier: 2,
    accuracy: 85,
    evasion: 15,
    manaRegen: 4,
};

// Standard weight budget for Tier-1 jobs (future Tier-2/3 jobs may use
// 70 / 100 pts). Each weight point converts into flat stat bonuses scaled
// from DEFAULT_MAX (`DEFAULT_MAX[stat] / 500`, so 50 pts = 10% of Lv.100 max),
// unlocked progressively across Job Levels 1..10 (40% -> 60% -> 80% -> 100%).
export const JOB_STAT_BUDGET = 50;
export const JOB_WEIGHT_DIVISOR = 500;

export const JOB_XP_PER_LEVEL = 100;
export const JOB_LEVEL_CAP = 10;

export const JOB_STAT_MASTERY_TIERS: ReadonlyArray<{ minJobLevel: number; scale: number }> = [
    { minJobLevel: 10, scale: 1.0 },
    { minJobLevel: 7, scale: 0.8 },
    { minJobLevel: 4, scale: 0.6 },
    { minJobLevel: 1, scale: 0.4 },
];

/** Share (0.4..1.0) of a job's statBonuses unlocked at the given job level (1..10). */
export function jobStatMasteryScale(jobLevel: number): number {
    for (const tier of JOB_STAT_MASTERY_TIERS) {
        if (jobLevel >= tier.minJobLevel) return tier.scale;
    }
    return 0.4;
}

export const JOB_STAT_WEIGHTS: Record<StatKey, number> = {
    hp: DEFAULT_MAX.totalHp / JOB_WEIGHT_DIVISOR,
    totalHp: DEFAULT_MAX.totalHp / JOB_WEIGHT_DIVISOR,
    attack: DEFAULT_MAX.attack / JOB_WEIGHT_DIVISOR,
    defence: DEFAULT_MAX.defence / JOB_WEIGHT_DIVISOR,
    magicDefence: DEFAULT_MAX.magicDefence / JOB_WEIGHT_DIVISOR,
    magic: DEFAULT_MAX.magic / JOB_WEIGHT_DIVISOR,
    speed: DEFAULT_MAX.speed / JOB_WEIGHT_DIVISOR,
    critChance: 0.5,
    critMultiplier: 0,
    accuracy: 2,
    evasion: 2,
    manaRegen: 0.5,
};

/**
 * Converts a weighted job stat allocation (e.g. 50 total weight points,
 * allowing negative weights such as heavy-armor evasion penalties) into
 * flat Lv.1 statBonuses scaled by JOB_STAT_WEIGHTS. Setting `hp` automatically
 * mirrors into `totalHp`.
 */
export function jobBonusesFromWeights(
    weights: Partial<Record<StatKey, number>>,
    extras: { taunt?: number } = {},
): Partial<Record<StatKey, number>> & { taunt?: number } {
    const bonuses: Partial<Record<StatKey, number>> & { taunt?: number } = {};
    for (const key of STAT_KEYS) {
        if (key === 'totalHp') continue;
        const points = weights[key];
        if (!points) continue;
        const value = Math.round(points * JOB_STAT_WEIGHTS[key] * 100) / 100;
        bonuses[key] = value;
        if (key === 'hp') bonuses.totalHp = value;
    }
    if (extras.taunt !== undefined) bonuses.taunt = extras.taunt;
    return bonuses;
}

// The growth profile: the per-stat growth ratios ONLY (a multiplier
// over the default per-level gain; 1 = default, >1 improves, <1
// worsens, 0 freezes; missing stats use 1). The level-1 base lives
// elsewhere: DEFAULT_BASE is the common start, jobs layer their
// statBonuses on top, creatures and legacy fixtures declare complete
// bases of their own.
export type GrowthProfile = StatBlock;

export type ResolvedGrowth = {
    gainPerLevel: Record<StatKey, number>;
};

/** Resolves the per-level gains of a growth profile: the 60% share of
 *  each theoretical maximum spread over the level cap, times the
 *  profile's ratio (missing ratios use 1). */
export function resolveGrowth(ratios: GrowthProfile): ResolvedGrowth {
    const gainPerLevel = {} as Record<StatKey, number>;
    for (const stat of STAT_KEYS) {
        gainPerLevel[stat] = (DEFAULT_MAX[stat] * DEFAULT_GROWTH_RATE / LEVEL_CAP) * (ratios[stat] ?? 1);
    }
    return { gainPerLevel };
}

// Invisible per-character stat variation & difficulty handicap defaults.
// Normal generated characters roll ±12% per scalable stat from their seed;
// testing / battleground defaults to 0%; the main hero starts at +8% handicap, 0% variance.
export const DEFAULT_GAME_VARIANCE_PERCENT = 12;
export const DEFAULT_TEST_VARIANCE_PERCENT = 0;
export const MAIN_CHARACTER_HANDICAP_PERCENT = 8;

const MIN_STAT_MULTIPLIER = 0.1;

/** Stats affected by character handicap and seeded per-stat variance. */
export const SCALABLE_STAT_KEYS: ReadonlySet<StatKey> = new Set<StatKey>([
    'hp',
    'totalHp',
    'attack',
    'defence',
    'magicDefence',
    'magic',
    'speed',
    'critChance',
]);

export type CharacterStatScaling = {
    seed?: number;
    variancePercent?: number;
    handicapPercent?: number;
};

/** Generates a random positive 32-bit character seed. */
export function createCharacterSeed(random: () => number = Math.random): number {
    return (Math.floor(random() * 0x7fffffff) % 0x7fffffff) + 1;
}

/**
 * Deterministic order-independent hash of (seed, statKey) -> [-1, 1].
 * Hashing each stat by name means adding new stats to STAT_KEYS never shifts
 * existing saved characters' stat rolls.
 */
function seededUnitRoll(seed: number, stat: StatKey): number {
    const key = stat === 'hp' ? 'totalHp' : stat;
    let hash = (seed ^ 0x811c9dc5) >>> 0;
    for (let i = 0; i < key.length; i += 1) {
        hash ^= key.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x7feb352d) >>> 0;
    hash ^= hash >>> 15;
    hash = Math.imul(hash, 0x846ca68b) >>> 0;
    hash ^= hash >>> 16;
    const unit = (hash >>> 0) / 0xffffffff;
    return unit * 2 - 1;
}

/** Uniform handicap multiplier (e.g. -10 -> 0.90, +8 -> 1.08), clamped safely above 0. */
export function handicapMultiplierOf(handicapPercent?: number): number {
    if (!handicapPercent) return 1;
    return Math.max(MIN_STAT_MULTIPLIER, 1 + handicapPercent / 100);
}

/**
 * Combined invisible stat multiplier for one stat:
 *   (1 + handicapPercent / 100) * (1 + seededRoll(seed, stat) * variancePercent / 100).
 * Non-scalable stats (accuracy, evasion, critMultiplier, manaRegen) stay at 1.
 */
export function statMultiplierFor(stat: StatKey, scaling?: CharacterStatScaling): number {
    if (!scaling || !SCALABLE_STAT_KEYS.has(stat)) return 1;
    const handicap = handicapMultiplierOf(scaling.handicapPercent);
    const variance = scaling.variancePercent && scaling.seed !== undefined ?
        1 + seededUnitRoll(scaling.seed, stat) * (scaling.variancePercent / 100) :
        1;
    return Math.max(MIN_STAT_MULTIPLIER, handicap * variance);
}

/** One stat at the given level (clamped to [1, LEVEL_CAP]):
 *  (base + (level − 1) × gain) × statMultiplierFor(stat, scaling).
 *  The base's missing stats inherit the generic DEFAULT_BASE values.
 *  hp mirrors totalHp (a character is always at full life when it levels). */
export function statAtLevelValue(
    base: StatBlock,
    ratios: GrowthProfile,
    level: number,
    stat: StatKey,
    scaling?: CharacterStatScaling,
): number {
    if (stat === 'hp') return statAtLevelValue(base, ratios, level, 'totalHp', scaling);
    const clamped = Math.min(LEVEL_CAP, Math.max(1, level));
    const raw = (base[stat] ?? DEFAULT_BASE[stat]) + (clamped - 1) * resolveGrowth(ratios).gainPerLevel[stat];
    const value = raw * statMultiplierFor(stat, scaling);
    return Math.round(value * 100) / 100;
}

/** The full stat block at the given level, from the base, ratios, and optional scaling. */
export function statBlockAtLevel(
    base: StatBlock,
    ratios: GrowthProfile,
    level: number,
    scaling?: CharacterStatScaling,
): Record<StatKey, number> {
    const stats = {} as Record<StatKey, number>;
    for (const stat of STAT_KEYS) {
        stats[stat] = statAtLevelValue(base, ratios, level, stat, scaling);
    }
    return stats;
}

/**
 * Rewrites the character's base stats to their level values (the
 * base's missing stats inherit DEFAULT_BASE). With `heal` (default)
 * the character also returns to full hp.
 */
export function applyGrowthProfile(
    character: Character,
    base: StatBlock,
    ratios: GrowthProfile,
    level: number,
    heal = true,
): void {
    const stats = statBlockAtLevel(base, ratios, level);
    Object.assign(character.stats, stats);
    if (heal) {
        character.stats.hp = character.stats.totalHp;
        character.stats.isAlive = 1;
    }
}
