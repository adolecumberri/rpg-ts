import type { Character } from '../../../src';
import {
    DEFAULT_BASE,
    JOB_LEVEL_CAP,
    JOB_STAT_WEIGHTS,
    resolveGrowth,
} from '../config/growth';
import { jobById, scaledJobBonuses } from '../jobs/rules';
import type { JobsId } from '../types/jobs';
import { clampLevel } from '../types/level';
import type { Level } from '../types/level';
import {
    DEFAULT_EFFORT_CLICKER,
    DEFAULT_EFFORT_DIFFICULTY,
    EFFORT_DIFFICULTY_RATIOS,
    EFFORT_EQUIPMENT_SLOT_COUNT,
    EFFORT_EXPECTED_JOB_LEVEL_TIERS,
    EFFORT_ITEM_WEIGHT_PER_SLOT_TIERS,
    EFFORT_MULTI_SLOT_HANDICAP,
    EFFORT_PROFILES,
    EFFORT_STAT_KEYS,
} from './constants';
import type {
    CharacterEffortScore,
    EffortClickerConfig,
    EffortMission,
    EffortMissionConfig,
    EffortProfile,
    EffortSlotHandicapConfig,
    EffortStatBlock,
    EffortStatContribution,
    EffortStatKey,
    EffortStatWeights,
    EffortTypeId,
    PartyEffortScore,
    PureArchetypeBenchmark,
} from './types';

function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

function round4(value: number): number {
    return Math.round(value * 10000) / 10000;
}

/** Converts a raw stat value into unified weight points using JOB_STAT_WEIGHTS. */
export function statToWeightPoints(stat: EffortStatKey, rawValue: number): number {
    const unit = JOB_STAT_WEIGHTS[stat];
    if (!(unit > 0) || !Number.isFinite(rawValue)) return 0;
    return rawValue / unit;
}

/** Converts unified weight points back into a raw stat value using JOB_STAT_WEIGHTS. */
export function weightPointsToStat(stat: EffortStatKey, weightPoints: number): number {
    if (!Number.isFinite(weightPoints)) return 0;
    return weightPoints * JOB_STAT_WEIGHTS[stat];
}

/** Resolves an EffortProfile from either a profile id or an EffortProfile object. */
export function resolveEffortProfile(profileOrTypeId: EffortTypeId | EffortProfile): EffortProfile {
    return typeof profileOrTypeId === 'string' ? EFFORT_PROFILES[profileOrTypeId] : profileOrTypeId;
}

/** Expected item weight points per equipment slot (3..7) for a given character level. */
export function expectedItemWeightPerSlot(level: number): number {
    const safeLevel = clampLevel(level);
    for (const tier of EFFORT_ITEM_WEIGHT_PER_SLOT_TIERS) {
        if (safeLevel >= tier.minLevel) return tier.weightPerSlot;
    }
    return EFFORT_ITEM_WEIGHT_PER_SLOT_TIERS[EFFORT_ITEM_WEIGHT_PER_SLOT_TIERS.length - 1].weightPerSlot;
}

/** Expected held-job level (1..10) on the pure benchmark for a given character level. */
export function expectedJobLevelFor(level: number): number {
    const safeLevel = clampLevel(level);
    for (const tier of EFFORT_EXPECTED_JOB_LEVEL_TIERS) {
        if (safeLevel >= tier.minLevel) return tier.jobLevel;
    }
    return 1;
}

/**
 * Scores a raw stat block against an effort stat-weight profile in unified weight-point space.
 * Includes every stat in EFFORT_STAT_KEYS (including DEFAULT_BASE when scoring characters/benchmarks).
 */
export function scoreStatBlock(
    stats: Partial<EffortStatBlock>,
    weights: EffortStatWeights,
): { totalScore: number; contributions: EffortStatContribution[] } {
    const contributions: EffortStatContribution[] = [];
    let total = 0;

    for (const stat of EFFORT_STAT_KEYS) {
        const rawValue = Math.max(0, stats[stat] ?? 0);
        const weightPoints = statToWeightPoints(stat, rawValue);
        const profileWeight = Math.max(0, weights[stat] ?? 0);
        const weightedScore = weightPoints * profileWeight;
        total += weightedScore;
        contributions.push({
            stat,
            rawValue: round2(rawValue),
            weightPoints: round2(weightPoints),
            profileWeight,
            weightedScore: round2(weightedScore),
        });
    }

    return {
        totalScore: round2(total),
        contributions,
    };
}

/**
 * Scores one live Character using effective stats via `character.getStat(stat)`
 * (which already compounds DEFAULT_BASE + level-up growth + job/affinity bonuses + items + buffs).
 */
export function scoreCharacterEffort(
    character: Character,
    profileOrTypeId: EffortTypeId | EffortProfile,
): CharacterEffortScore {
    const profile = resolveEffortProfile(profileOrTypeId);
    const effectiveStats = {} as EffortStatBlock;

    for (const stat of EFFORT_STAT_KEYS) {
        effectiveStats[stat] = Math.max(0, character.getStat(stat) ?? 0);
    }

    const { totalScore, contributions } = scoreStatBlock(effectiveStats, profile.statWeights);
    return {
        characterId: character.id,
        characterName: character.name,
        totalScore,
        contributions,
    };
}

/** Scores a party of Characters participating in an Effort mission. */
export function scorePartyEffort(
    characters: readonly Character[],
    profileOrTypeId: EffortTypeId | EffortProfile,
): PartyEffortScore {
    const profile = resolveEffortProfile(profileOrTypeId);
    const members = characters.map((character) => scoreCharacterEffort(character, profile));
    const totalScore = round2(members.reduce((sum, member) => sum + member.totalScore, 0));
    return { totalScore, members };
}

export type PureArchetypeBenchmarkOptions = {
    readonly type: EffortTypeId;
    readonly level: Level;
    readonly referenceJobId?: JobsId;
    readonly expectedJobLevel?: number;
    readonly equipmentSlots?: number;
    readonly itemWeightPerSlot?: number;
};

/**
 * Calculates the pure-built single-character power `X` for an effort archetype at `level`:
 *   totalStats = DEFAULT_BASE
 *              + (level - 1) * pureJobGrowth(referenceJob)
 *              + scaledJobBonuses(referenceJob, expectedJobLevel)
 *              + expectedItemStats(equipmentSlots * itemWeightPerSlot)
 *
 * All four components are preserved individually for inspection and balance testing.
 */
export function computePureArchetypeBenchmark(
    options: PureArchetypeBenchmarkOptions,
): PureArchetypeBenchmark {
    const profile = EFFORT_PROFILES[options.type];
    const level = clampLevel(options.level);
    const referenceJobId = options.referenceJobId ?? profile.referenceJobId;
    const referenceJob = jobById(referenceJobId);
    if (!referenceJob) {
        throw new Error(`Unknown referenceJobId "${referenceJobId}" for effort profile "${profile.id}".`);
    }

    const rawJobLevel = options.expectedJobLevel ?? expectedJobLevelFor(level);
    const expectedJobLevel = Math.min(JOB_LEVEL_CAP, Math.max(1, Math.round(rawJobLevel)));
    const equipmentSlots = Math.max(0, Math.round(options.equipmentSlots ?? EFFORT_EQUIPMENT_SLOT_COUNT));
    const itemWeightPerSlot = Math.max(0, options.itemWeightPerSlot ?? expectedItemWeightPerSlot(level));
    const totalItemWeight = round2(equipmentSlots * itemWeightPerSlot);

    const resolvedGrowth = resolveGrowth(referenceJob.growth ?? {});
    const jobBonuses = scaledJobBonuses(referenceJob, expectedJobLevel);

    const baseStats = {} as EffortStatBlock;
    const growthStats = {} as EffortStatBlock;
    const jobStats = {} as EffortStatBlock;
    const itemStats = {} as EffortStatBlock;
    const totalStats = {} as EffortStatBlock;

    for (const stat of EFFORT_STAT_KEYS) {
        const base = DEFAULT_BASE[stat];
        const growth = (level - 1) * resolvedGrowth.gainPerLevel[stat];
        const job = Math.max(0, jobBonuses[stat] ?? 0);
        const item = weightPointsToStat(stat, totalItemWeight * profile.statWeights[stat]);

        baseStats[stat] = round2(base);
        growthStats[stat] = round2(growth);
        jobStats[stat] = round2(job);
        itemStats[stat] = round2(item);
        totalStats[stat] = round2(base + growth + job + item);
    }

    const baseScore = scoreStatBlock(baseStats, profile.statWeights).totalScore;
    const growthScore = scoreStatBlock(growthStats, profile.statWeights).totalScore;
    const jobScore = scoreStatBlock(jobStats, profile.statWeights).totalScore;
    const itemScore = scoreStatBlock(itemStats, profile.statWeights).totalScore;
    const pureCharacterPower = scoreStatBlock(totalStats, profile.statWeights).totalScore;

    return {
        profileId: profile.id,
        referenceJobId,
        level,
        expectedJobLevel,
        equipmentSlots,
        itemWeightPerSlot,
        totalItemWeight,
        baseStats,
        growthStats,
        jobStats,
        itemStats,
        totalStats,
        components: {
            baseScore,
            growthScore,
            jobScore,
            itemScore,
        },
        pureCharacterPower,
    };
}

/**
 * Logarithmic clicker multiplier in [0, clicker.maxBonusRatio].
 * Applies to the participating characters' own effort power, never to the mission target.
 */
export function calculateClickBonusRatio(
    clicks: number,
    clicker: EffortClickerConfig = DEFAULT_EFFORT_CLICKER,
): number {
    if (!clicker.enabled || clicker.maxBonusRatio <= 0 || clicker.maxClicks <= 0) return 0;
    const safeClicks = Math.max(0, Math.floor(clicks));
    if (safeClicks === 0) return 0;

    const clamped = Math.min(safeClicks, clicker.maxClicks);
    const k = Math.max(0, clicker.logCurvature);
    const normalized = k > 0 ?
        Math.log(1 + k * clamped) / Math.log(1 + k * clicker.maxClicks) :
        clamped / clicker.maxClicks;

    return Math.min(clicker.maxBonusRatio, clicker.maxBonusRatio * normalized);
}

/**
 * Total cumulative bonus effort points granted by `clicks` clicks,
 * strictly scaled from `partyPower` (never from `targetEffort`).
 */
export function calculateClickBonusPoints(
    partyPower: number,
    clicks: number,
    clicker: EffortClickerConfig = DEFAULT_EFFORT_CLICKER,
): number {
    if (!Number.isFinite(partyPower) || partyPower <= 0) return 0;
    return round2(partyPower * calculateClickBonusRatio(clicks, clicker));
}

/**
 * Marginal effort points added by click number `nextClickCount` (1-indexed).
 * Computed from the logarithmic ratio difference so UI layers never compute math.
 */
export function calculateClickDeltaPoints(
    partyPower: number,
    nextClickCount: number,
    clicker: EffortClickerConfig = DEFAULT_EFFORT_CLICKER,
): number {
    if (!Number.isFinite(partyPower) || partyPower <= 0) return 0;
    const safeCount = Math.floor(nextClickCount);
    if (safeCount <= 0) return 0;
    const before = calculateClickBonusRatio(safeCount - 1, clicker);
    const after = calculateClickBonusRatio(safeCount, clicker);
    return round2(Math.max(0, partyPower * (after - before)));
}

/**
 * Computes the marginal difficulty ratio contributed by each participant slot (1..maxParticipants).
 * Slot 1 adds `baseRatio`; each additional slot steps down by `handicap.step`,
 * floored at `max(handicap.minSlotRatio, baseRatio - handicap.maxReduction)`.
 *
 * Example (`baseRatio = 0.60`, step = 0.08, maxReduction = 0.25):
 *   4 PJ -> [0.60, 0.52, 0.44, 0.36] (sum 1.92)
 *   5 PJ -> [0.60, 0.52, 0.44, 0.36, 0.35] (slot 5 hits floor 0.60 - 0.25 = 0.35)
 */
export function calculateSlotDifficultyRatios(
    baseRatio: number,
    maxParticipants: number,
    handicap: EffortSlotHandicapConfig = EFFORT_MULTI_SLOT_HANDICAP,
): number[] {
    const count = Math.max(1, Math.floor(maxParticipants));
    const safeStep = Math.max(0, handicap.step);
    const safeMaxReduction = Math.max(0, handicap.maxReduction);
    const rawFloor = Math.max(handicap.minSlotRatio, baseRatio - safeMaxReduction);
    const effectiveFloor = Math.min(baseRatio, rawFloor);

    const ratios: number[] = [];
    for (let index = 0; index < count; index += 1) {
        const value = Math.max(effectiveFloor, baseRatio - index * safeStep);
        ratios.push(round4(value));
    }
    return ratios;
}

/**
 * Pure factory that builds a calibrated, immutable EffortMission from its level,
 * effort archetype, allowed participant slots, base difficulty ratio (with multi-slot
 * diminishing handicap), 100-tick clicker config, and optional onWin/onFail hooks.
 */
export function createEffortMission(config: EffortMissionConfig): EffortMission {
    if (!config.id || config.id.trim().length === 0) {
        throw new Error('EffortMission requires a non-empty id.');
    }
    if (!Number.isInteger(config.maxParticipants) || config.maxParticipants < 1) {
        throw new Error('EffortMission maxParticipants must be a positive integer.');
    }

    const profile = EFFORT_PROFILES[config.type];
    const difficultyRatio = config.difficultyRatio ??
        EFFORT_DIFFICULTY_RATIOS[config.difficulty ?? DEFAULT_EFFORT_DIFFICULTY];
    if (!Number.isFinite(difficultyRatio) || difficultyRatio <= 0) {
        throw new Error('EffortMission difficultyRatio must be a positive number.');
    }

    const handicap: EffortSlotHandicapConfig = {
        ...EFFORT_MULTI_SLOT_HANDICAP,
        ...(config.slotHandicap ?? {}),
    };

    const clicker: EffortClickerConfig = {
        ...DEFAULT_EFFORT_CLICKER,
        ...(config.clicker ?? {}),
    };
    if (!Number.isFinite(clicker.durationSec) || clicker.durationSec <= 0) {
        throw new Error('EffortMission clicker.durationSec must be greater than 0.');
    }
    if (!Number.isInteger(clicker.totalTicks) || clicker.totalTicks < 1) {
        throw new Error('EffortMission clicker.totalTicks must be a positive integer.');
    }

    const benchmark = computePureArchetypeBenchmark({
        type: config.type,
        level: config.level,
        referenceJobId: config.referenceJobId,
        expectedJobLevel: config.expectedJobLevel,
        equipmentSlots: config.equipmentSlots,
        itemWeightPerSlot: config.itemWeightPerSlot,
    });

    const slotDifficultyRatios = calculateSlotDifficultyRatios(
        difficultyRatio,
        config.maxParticipants,
        handicap,
    );
    const totalDifficultyMultiplier = round4(
        slotDifficultyRatios.reduce((sum, ratio) => sum + ratio, 0),
    );
    const effectiveDifficultyRatio = round4(totalDifficultyMultiplier / config.maxParticipants);

    const purePartyPower = round2(benchmark.pureCharacterPower * config.maxParticipants);
    const targetEffort = round2(benchmark.pureCharacterPower * totalDifficultyMultiplier);
    const tickIntervalMs = round2((clicker.durationSec * 1000) / clicker.totalTicks);

    return {
        id: config.id,
        title: config.title,
        description: config.description ?? profile.description,
        type: config.type,
        profile,
        level: benchmark.level,
        maxParticipants: config.maxParticipants,
        difficultyRatio,
        slotDifficultyRatios,
        totalDifficultyMultiplier,
        effectiveDifficultyRatio,
        benchmark,
        purePartyPower,
        targetEffort,
        clicker,
        tickIntervalMs,
        onWin: config.onWin,
        onFail: config.onFail,
    };
}
