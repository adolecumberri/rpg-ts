import { JOBS_ID } from '../types/jobs';
import { EFFORT_DIFFICULTY_ID, EFFORT_TYPE_ID } from './types';
import type {
    EffortClickerConfig,
    EffortDifficultyId,
    EffortProfile,
    EffortSlotHandicapConfig,
    EffortStatKey,
    EffortTypeId,
} from './types';

/** Ordered list of stats scored by Effort missions. */
export const EFFORT_STAT_KEYS: readonly EffortStatKey[] = [
    'attack',
    'defence',
    'magic',
    'magicDefence',
    'speed',
    'totalHp',
] as const;

/**
 * Total equipment slot capacity units per character in DEFAULT_LOADOUT:
 * hand (2: dual-wield, weapon+shield, or 2H) + hat (1) + armor (1) + accessory (1) = 5.
 */
export const EFFORT_EQUIPMENT_SLOT_COUNT = 5;

/** Default number of discrete progression ticks across an effort window. */
export const EFFORT_TOTAL_TICKS = 100;

/**
 * Expected item stat-weight points per equipment slot (3..7) by character level band.
 * Ordered highest-threshold first so lookup returns the first matching tier.
 */
export const EFFORT_ITEM_WEIGHT_PER_SLOT_TIERS: ReadonlyArray<{
    readonly minLevel: number;
    readonly weightPerSlot: number;
}> = [
    { minLevel: 81, weightPerSlot: 7 },
    { minLevel: 61, weightPerSlot: 6 },
    { minLevel: 41, weightPerSlot: 5 },
    { minLevel: 21, weightPerSlot: 4 },
    { minLevel: 1, weightPerSlot: 3 },
];

/**
 * Expected held-job level (1..10) on the pure-built benchmark by character level band.
 * Maps cleanly onto JOB_STAT_MASTERY_TIERS (JLv 1->40%, 4->60%, 7->80%, 10->100%).
 */
export const EFFORT_EXPECTED_JOB_LEVEL_TIERS: ReadonlyArray<{
    readonly minLevel: number;
    readonly jobLevel: number;
}> = [
    { minLevel: 35, jobLevel: 10 },
    { minLevel: 20, jobLevel: 7 },
    { minLevel: 10, jobLevel: 4 },
    { minLevel: 1, jobLevel: 1 },
];

/** Base target effort for slot 1 as a share of pure-archetype power X. */
export const EFFORT_DIFFICULTY_RATIOS: Readonly<Record<EffortDifficultyId, number>> = {
    [EFFORT_DIFFICULTY_ID.EASY]: 0.55,
    [EFFORT_DIFFICULTY_ID.STANDARD]: 0.70,
    [EFFORT_DIFFICULTY_ID.HARD]: 0.85,
    [EFFORT_DIFFICULTY_ID.EXTREME]: 0.95,
};

export const DEFAULT_EFFORT_DIFFICULTY: EffortDifficultyId = EFFORT_DIFFICULTY_ID.STANDARD;

/**
 * Multi-participant difficulty handicap:
 * Additional character slots add progressively less difficulty (-8% per extra slot)
 * because a larger squad is unlikely to consist solely of pure specialists,
 * floored at `baseDifficulty - 25%` (never below `minSlotRatio`).
 */
export const EFFORT_MULTI_SLOT_HANDICAP: EffortSlotHandicapConfig = {
    step: 0.08,
    maxReduction: 0.25,
    minSlotRatio: 0.10,
};

/**
 * Default timed 100-tick + clicker window configuration:
 * - 4s span across 100 discrete ticks (40ms per tick)
 * - 10..25 clicks target band
 * - Logarithmic bonus capped at +20% of the characters' own power (never the mission target).
 */
export const DEFAULT_EFFORT_CLICKER: EffortClickerConfig = {
    enabled: true,
    durationSec: 4,
    totalTicks: EFFORT_TOTAL_TICKS,
    minClicks: 10,
    maxClicks: 25,
    maxBonusRatio: 0.20,
    logCurvature: 0.25,
};

/**
 * Effort profiles: every profile's `statWeights` sums to 1.0 in unified weight-point space.
 * Changing or adding a profile automatically updates benchmark calibration and scoring.
 */
export const EFFORT_PROFILES: Readonly<Record<EffortTypeId, EffortProfile>> = {
    [EFFORT_TYPE_ID.PURSUIT]: {
        id: EFFORT_TYPE_ID.PURSUIT,
        title: 'Pursuit & Escape',
        description: 'High-speed chase or escape: speed and attack lead, physical resilience helps slightly, magic adds nothing.',
        referenceJobId: JOBS_ID.PIRATE_JOB,
        statWeights: {
            speed: 0.50,
            attack: 0.30,
            defence: 0.15,
            totalHp: 0.05,
            magic: 0,
            magicDefence: 0,
        },
    },
    [EFFORT_TYPE_ID.HEAVY_LIFT]: {
        id: EFFORT_TYPE_ID.HEAVY_LIFT,
        title: 'Heavy Push',
        description: 'Brute physical exertion: strength leads, armor/stamina support, speed and magic contribute almost nothing.',
        referenceJobId: JOBS_ID.SOLDIER_JOB,
        statWeights: {
            attack: 0.55,
            defence: 0.30,
            totalHp: 0.10,
            speed: 0.05,
            magic: 0,
            magicDefence: 0,
        },
    },
    [EFFORT_TYPE_ID.ARCANE_RESEARCH]: {
        id: EFFORT_TYPE_ID.ARCANE_RESEARCH,
        title: 'Arcane Channeling',
        description: 'Magical research or ritual: magic and magic defence dominate, speed assists slightly, physical stats add nothing.',
        referenceJobId: JOBS_ID.MAGE_JOB,
        statWeights: {
            magic: 0.55,
            magicDefence: 0.30,
            speed: 0.10,
            totalHp: 0.05,
            attack: 0,
            defence: 0,
        },
    },
};

export const ALL_EFFORT_PROFILES: readonly EffortProfile[] = Object.values(EFFORT_PROFILES);
