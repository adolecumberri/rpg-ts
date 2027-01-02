import type { JobsId } from '../types/jobs';
import type { Level } from '../types/level';

/** Stats that can participate in Effort mission scoring. */
export type EffortStatKey =
    | 'attack'
    | 'defence'
    | 'magic'
    | 'magicDefence'
    | 'speed'
    | 'totalHp';

/** Stat value block restricted to effort-relevant stats. */
export type EffortStatBlock = Record<EffortStatKey, number>;

/** Partial stat weight allocation; values should be non-negative and sum to 1. */
export type EffortStatWeights = Partial<Record<EffortStatKey, number>>;

/** Canonical effort archetypes (each weights stats differently). */
export const EFFORT_TYPE_ID = {
    PURSUIT: 'pursuit',
    HEAVY_LIFT: 'heavy_lift',
    ARCANE_RESEARCH: 'arcane_research',
} as const;

export type EffortTypeId = typeof EFFORT_TYPE_ID[keyof typeof EFFORT_TYPE_ID];

/** Preset difficulty ratios expressed as a share of pure-archetype power X. */
export const EFFORT_DIFFICULTY_ID = {
    EASY: 'easy',
    STANDARD: 'standard',
    HARD: 'hard',
    EXTREME: 'extreme',
} as const;

export type EffortDifficultyId = typeof EFFORT_DIFFICULTY_ID[keyof typeof EFFORT_DIFFICULTY_ID];

/** Static definition of an effort archetype. */
export type EffortProfile = {
    readonly id: EffortTypeId;
    readonly title: string;
    readonly description: string;
    /** Pure-growth benchmark job used to derive reference power X. */
    readonly referenceJobId: JobsId;
    /** Normalized stat weights (sum = 1.0) applied in unified weight-point space. */
    readonly statWeights: Readonly<Record<EffortStatKey, number>>;
};

/** Configuration for the timed 100-tick window and optional clicker bonus. */
export type EffortClickerConfig = {
    /** Whether clicking adds bonus effort during the attempt. */
    readonly enabled: boolean;
    /** Total duration of the effort window in seconds (typically 3..5s). */
    readonly durationSec: number;
    /** Total discrete progression ticks across the window (default 100). */
    readonly totalTicks: number;
    /** Reference lower click band (used for UI hints / pacing telemetry). */
    readonly minClicks: number;
    /** Click count at which the logarithmic bonus reaches its cap. */
    readonly maxClicks: number;
    /** Maximum bonus as a fraction of the party's own base power (e.g. 0.20 = +20%). */
    readonly maxBonusRatio: number;
    /** Logarithmic curvature k in ln(1 + k * clicks) / ln(1 + k * maxClicks). */
    readonly logCurvature: number;
};

/** Per-stat contribution breakdown for one scored stat block or character. */
export type EffortStatContribution = {
    readonly stat: EffortStatKey;
    readonly rawValue: number;
    readonly weightPoints: number;
    readonly profileWeight: number;
    readonly weightedScore: number;
};

/** Scored effort breakdown for a single character. */
export type CharacterEffortScore = {
    readonly characterId: string;
    readonly characterName: string;
    readonly totalScore: number;
    readonly contributions: readonly EffortStatContribution[];
};

/** Scored effort breakdown for an entire participating party. */
export type PartyEffortScore = {
    readonly totalScore: number;
    readonly members: readonly CharacterEffortScore[];
};

/** Component-by-component breakdown of the pure-archetype benchmark X. */
export type PureArchetypeComponents = {
    /** Contribution from DEFAULT_BASE (starting character stats at Lv.1). */
    readonly baseScore: number;
    /** Contribution from pure job level-up growth from Lv.1 to mission level. */
    readonly growthScore: number;
    /** Contribution from held job statBonuses at expectedJobLevel. */
    readonly jobScore: number;
    /** Contribution from expected equipment weight (slots * itemWeightPerSlot). */
    readonly itemScore: number;
};

/** Complete theoretical benchmark for one pure-built specialist at a given level. */
export type PureArchetypeBenchmark = {
    readonly profileId: EffortTypeId;
    readonly referenceJobId: JobsId;
    readonly level: Level;
    readonly expectedJobLevel: number;
    readonly equipmentSlots: number;
    readonly itemWeightPerSlot: number;
    readonly totalItemWeight: number;
    readonly baseStats: Readonly<EffortStatBlock>;
    readonly growthStats: Readonly<EffortStatBlock>;
    readonly jobStats: Readonly<EffortStatBlock>;
    readonly itemStats: Readonly<EffortStatBlock>;
    readonly totalStats: Readonly<EffortStatBlock>;
    readonly components: PureArchetypeComponents;
    /** Pure single-character specialist power X. */
    readonly pureCharacterPower: number;
};

/** Resolved terminal status of an EffortRun. */
export type EffortTerminalStatus = 'won' | 'lost';

/** Payload passed to `onWin` / `onFail` callbacks when an EffortRun finishes. */
export type EffortOutcome = {
    readonly mission: EffortMission;
    readonly status: EffortTerminalStatus;
    readonly party: PartyEffortScore;
    readonly clicks: number;
    readonly ticksElapsed: number;
    readonly totalTicks: number;
    readonly basePoints: number;
    readonly clickBonusPoints: number;
    readonly totalPoints: number;
    readonly targetEffort: number;
    readonly powerRatio: number;
    readonly clickBonusRatio: number;
};

/** Optional lifecycle callbacks fired once when an EffortRun resolves. */
export type EffortCallbacks = {
    readonly onWin?: (outcome: EffortOutcome) => void;
    readonly onFail?: (outcome: EffortOutcome) => void;
};

/** Diminishing difficulty handicap applied to each additional participant slot. */
export type EffortSlotHandicapConfig = {
    /** Marginal difficulty reduction per extra slot (e.g. 0.08 -> 60%, 52%, 44%...). */
    readonly step: number;
    /** Maximum total reduction relative to base difficulty (e.g. 0.25 -> floor = d - 25%). */
    readonly maxReduction: number;
    /** Hard lower safety bound for very small custom base ratios. */
    readonly minSlotRatio: number;
};

/** Input parameters accepted by createEffortMission. */
export type EffortMissionConfig = EffortCallbacks & {
    readonly id: string;
    readonly title: string;
    readonly description?: string;
    readonly type: EffortTypeId;
    readonly level: Level;
    /** Maximum number of party members expected/allowed in this effort. */
    readonly maxParticipants: number;
    /** Preset difficulty id (defaults to 'standard' = 70% of pure single-character power). */
    readonly difficulty?: EffortDifficultyId;
    /** Optional explicit base ratio override for slot 1, takes precedence over `difficulty`. */
    readonly difficultyRatio?: number;
    /** Optional partial override for multi-participant diminishing difficulty handicap. */
    readonly slotHandicap?: Partial<EffortSlotHandicapConfig>;
    /** Optional override for the benchmark reference job. */
    readonly referenceJobId?: JobsId;
    /** Optional override for expected job level (1..10) on the pure benchmark. */
    readonly expectedJobLevel?: number;
    /** Optional override for expected item weight points per equipment slot (e.g. 3..7). */
    readonly itemWeightPerSlot?: number;
    /** Optional override for equipment slot count (defaults to 5). */
    readonly equipmentSlots?: number;
    /** Optional partial override for the timed 100-tick / clicker configuration. */
    readonly clicker?: Partial<EffortClickerConfig>;
};

/** Fully calibrated, immutable effort mission created by createEffortMission. */
export type EffortMission = EffortCallbacks & {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly type: EffortTypeId;
    readonly profile: EffortProfile;
    readonly level: Level;
    readonly maxParticipants: number;
    /** Base difficulty ratio for slot 1 (e.g. 0.70). */
    readonly difficultyRatio: number;
    /** Marginal difficulty ratio contributed by each participant slot (1..maxParticipants). */
    readonly slotDifficultyRatios: readonly number[];
    /** Sum of `slotDifficultyRatios` (targetEffort = pureCharacterPower * totalDifficultyMultiplier). */
    readonly totalDifficultyMultiplier: number;
    /** Average difficulty ratio per slot (`totalDifficultyMultiplier / maxParticipants`). */
    readonly effectiveDifficultyRatio: number;
    readonly benchmark: PureArchetypeBenchmark;
    /** Pure-built full-party power (maxParticipants * X). */
    readonly purePartyPower: number;
    /** Required effort threshold to succeed (pureCharacterPower * totalDifficultyMultiplier). */
    readonly targetEffort: number;
    readonly clicker: EffortClickerConfig;
    /** Milliseconds per tick for a UI timer (`durationSec * 1000 / totalTicks`). */
    readonly tickIntervalMs: number;
};

/** Lifecycle status of an active EffortRun. */
export type EffortRunStatus = 'idle' | 'running' | EffortTerminalStatus;

/** Snapshot of an effort attempt at a point in time. */
export type EffortRunSnapshot = {
    readonly missionId: string;
    readonly status: EffortRunStatus;
    readonly currentTick: number;
    readonly totalTicks: number;
    readonly remainingTicks: number;
    readonly tickIntervalMs: number;
    readonly elapsedSec: number;
    readonly remainingSec: number;
    readonly durationSec: number;
    readonly clicks: number;
    readonly partyPower: number;
    /** Passive base effort points added by each tick (`partyPower / totalTicks`). */
    readonly pointsPerTick: number;
    /** Cumulative passive effort points accumulated across `currentTick` ticks. */
    readonly basePoints: number;
    /** Logarithmic click bonus multiplier in [0, maxBonusRatio]. */
    readonly clickBonusRatio: number;
    /** Cumulative bonus effort points added by player clicks (scaled from partyPower). */
    readonly clickBonusPoints: number;
    /** Total effort accumulated so far (`basePoints + clickBonusPoints`). */
    readonly totalPoints: number;
    /** Projected final effort at tick `totalTicks` with current clicks. */
    readonly projectedTotalPoints: number;
    readonly targetEffort: number;
    /** Current accumulated effort divided by target effort. */
    readonly powerRatio: number;
    /** Normalized visual bar fill in [0, 1]. */
    readonly progress: number;
    readonly participantCount: number;
    readonly maxParticipants: number;
};

/** Return value of EffortRun.registerClick() for pure UI feedback (e.g. "+X.XX"). */
export type EffortClickResult = {
    readonly applied: boolean;
    /** Exact marginal effort points added by this click (0 if ignored or capped). */
    readonly deltaPoints: number;
    readonly snapshot: EffortRunSnapshot;
};

/** Deterministic outcome of evaluating an effort attempt for a given click count. */
export type EffortEvaluation = {
    readonly missionId: string;
    readonly won: boolean;
    readonly party: PartyEffortScore;
    readonly clicks: number;
    readonly clickBonusRatio: number;
    readonly clickBonusPoints: number;
    readonly effectivePower: number;
    readonly targetEffort: number;
    readonly powerRatio: number;
    /** Share of pure-archetype party power (party.totalScore / mission.purePartyPower). */
    readonly purePowerShare: number;
    /** Whether the base party power alone already passes without clicking. */
    readonly passesWithoutClicks: boolean;
    /** Whether clicking within maxClicks can turn a base loss into a win. */
    readonly winnableWithClicks: boolean;
};
