import {
    ALL_EFFORT_PROFILES,
    DEFAULT_EFFORT_CLICKER,
    EFFORT_DIFFICULTY_ID,
    EFFORT_DIFFICULTY_RATIOS,
    EFFORT_EQUIPMENT_SLOT_COUNT,
    EFFORT_MULTI_SLOT_HANDICAP,
    EFFORT_PROFILES,
    EFFORT_STAT_KEYS,
    EFFORT_TOTAL_TICKS,
    EFFORT_TYPE_ID,
    calculateClickBonusPoints,
    calculateClickBonusRatio,
    calculateClickDeltaPoints,
    calculateSlotDifficultyRatios,
    computePureArchetypeBenchmark,
    createEffortMission,
    createEffortRun,
    evaluateEffortAttempt,
    expectedItemWeightPerSlot,
    expectedJobLevelFor,
    scoreCharacterEffort,
    statToWeightPoints,
    weightPointsToStat,
} from '../worldTest/core/effort';
import type { EffortOutcome } from '../worldTest/core/effort';
import {
    DEFAULT_BASE,
    DEFAULT_TEST_VARIANCE_PERCENT,
    JOB_STAT_WEIGHTS,
} from '../worldTest/core/config/growth';
import { characterGenerator } from '../worldTest/core/generators/characterGenerator';
import {
    ARCHER_JOB,
    MAGE_JOB,
    PIRATE_JOB,
    SOLDIER_JOB,
    applyGrowthLevels,
    applyJobBonuses,
    jobById,
    removeJobBonuses,
} from '../worldTest/core/jobs';
import { ITEMS } from '../worldTest/core/constants/items';
import { JOBS_ID } from '../worldTest/core/types/jobs';
import type { Level } from '../worldTest/core/types/level';

function buildHybridMage(soldierLevels: number, mageLevels: number, jobLevel = 7) {
    // Starts at Lv.1 as Soldier, levels `soldierLevels` times as Soldier,
    // swaps cleanly to Mage, then levels `mageLevels` times as Mage.
    const hero = characterGenerator({
        job: SOLDIER_JOB,
        level: 1,
        id: 'hybrid_mage',
        name: 'Hybrid Mage',
        jobLevel: 1,
        variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
        handicapPercent: 0,
    });
    if (soldierLevels > 0) {
        applyGrowthLevels(hero, soldierLevels);
        hero.experience.level += soldierLevels;
    }
    removeJobBonuses(hero, SOLDIER_JOB, 1);
    hero.jobId = JOBS_ID.MAGE_JOB;
    applyJobBonuses(hero, MAGE_JOB, jobLevel);
    if (mageLevels > 0) {
        applyGrowthLevels(hero, mageLevels);
        hero.experience.level += mageLevels;
    }
    return hero;
}

describe('Effort missions — constants & stat weight normalization', () => {
    test('every effort profile has normalized weights summing to 1.0 and a valid reference job', () => {
        for (const profile of ALL_EFFORT_PROFILES) {
            expect(jobById(profile.referenceJobId)).toBeDefined();
            let sum = 0;
            for (const stat of EFFORT_STAT_KEYS) {
                const weight = profile.statWeights[stat];
                expect(weight).toBeGreaterThanOrEqual(0);
                sum += weight;
            }
            expect(sum).toBeCloseTo(1, 6);
        }
    });

    test('statToWeightPoints and weightPointsToStat round-trip cleanly using JOB_STAT_WEIGHTS', () => {
        for (const stat of EFFORT_STAT_KEYS) {
            const raw = DEFAULT_BASE[stat] * 2.5;
            const points = statToWeightPoints(stat, raw);
            expect(points).toBeCloseTo(raw / JOB_STAT_WEIGHTS[stat], 6);
            expect(weightPointsToStat(stat, points)).toBeCloseTo(raw, 6);
        }
    });

    test('expected item weight per slot scales from 3 to 7 across 5 equipment slots and defaults to 100 ticks', () => {
        expect(EFFORT_EQUIPMENT_SLOT_COUNT).toBe(5);
        expect(EFFORT_TOTAL_TICKS).toBe(100);
        expect(DEFAULT_EFFORT_CLICKER.totalTicks).toBe(100);
        expect(expectedItemWeightPerSlot(1)).toBe(3);
        expect(expectedItemWeightPerSlot(20)).toBe(3);
        expect(expectedItemWeightPerSlot(25)).toBe(4);
        expect(expectedItemWeightPerSlot(50)).toBe(5);
        expect(expectedItemWeightPerSlot(70)).toBe(6);
        expect(expectedItemWeightPerSlot(95)).toBe(7);
    });
});

describe('Effort missions — pure-archetype benchmark & DEFAULT_BASE accounting', () => {
    test('includes DEFAULT_BASE, pure growth, job bonuses, and 5-slot item weights in benchmark X', () => {
        const benchmark = computePureArchetypeBenchmark({
            type: EFFORT_TYPE_ID.ARCANE_RESEARCH,
            level: 20,
            expectedJobLevel: 7,
            itemWeightPerSlot: 5,
        });

        expect(benchmark.equipmentSlots).toBe(5);
        expect(benchmark.totalItemWeight).toBe(25);
        expect(benchmark.expectedJobLevel).toBe(7);

        // Starting stats (DEFAULT_BASE) must be explicitly included in the benchmark.
        for (const stat of EFFORT_STAT_KEYS) {
            expect(benchmark.baseStats[stat]).toBe(DEFAULT_BASE[stat]);
            expect(benchmark.totalStats[stat]).toBeCloseTo(
                benchmark.baseStats[stat] +
                benchmark.growthStats[stat] +
                benchmark.jobStats[stat] +
                benchmark.itemStats[stat],
                1,
            );
        }

        expect(benchmark.components.baseScore).toBeGreaterThan(0);
        expect(benchmark.components.growthScore).toBeGreaterThan(0);
        expect(benchmark.components.jobScore).toBeGreaterThan(0);
        expect(benchmark.components.itemScore).toBeGreaterThan(0);

        const componentSum =
            benchmark.components.baseScore +
            benchmark.components.growthScore +
            benchmark.components.jobScore +
            benchmark.components.itemScore;
        expect(benchmark.pureCharacterPower).toBeCloseTo(componentSum, 1);
    });

    test('pure benchmark X and targetEffort increase monotonically across levels 1..100', () => {
        const levels: Level[] = [1, 10, 20, 40, 65, 100];
        for (const profile of ALL_EFFORT_PROFILES) {
            let prevTarget = 0;
            for (const level of levels) {
                const mission = createEffortMission({
                    id: `scale_${profile.id}_${level}`,
                    title: `${profile.title} Lv.${level}`,
                    type: profile.id,
                    level,
                    maxParticipants: 1,
                });
                expect(mission.targetEffort).toBeGreaterThan(prevTarget);
                expect(mission.benchmark.expectedJobLevel).toBe(expectedJobLevelFor(level));
                expect(mission.tickIntervalMs).toBe(40);
                prevTarget = mission.targetEffort;
            }
        }
    });
});

describe('Effort missions — archetype balance (Lv.20 scenarios)', () => {
    test('Arcane Research Lv.20 (70% target): pure Mage breezes, hybrid Soldier->Mage passes, pure Soldier fails', () => {
        const mission = createEffortMission({
            id: 'arcane_lv20',
            title: 'Decipher the Gate Seal',
            type: EFFORT_TYPE_ID.ARCANE_RESEARCH,
            level: 20,
            maxParticipants: 1,
            difficulty: EFFORT_DIFFICULTY_ID.STANDARD,
            expectedJobLevel: 7,
            itemWeightPerSlot: 5,
        });

        expect(mission.difficultyRatio).toBe(EFFORT_DIFFICULTY_RATIOS.standard);
        expect(mission.targetEffort).toBeCloseTo(mission.purePartyPower * 0.70, 1);

        // 1. Pure Lv.20 Mage with mage gear -> passes easily with 0 clicks.
        const pureMage = characterGenerator({
            job: MAGE_JOB,
            level: 20,
            id: 'pure_mage',
            name: 'Pure Mage',
            jobLevel: 7,
            hand: ITEMS.arcane_staff,
            armor: ITEMS.mage_robe,
            accessories: [ITEMS.swift_ring],
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const pureEval = evaluateEffortAttempt(mission, [pureMage], 0);
        expect(pureEval.won).toBe(true);
        expect(pureEval.passesWithoutClicks).toBe(true);

        // 2. Hybrid Mage (10 level-ups as Soldier + 9 as Mage):
        // naked lands in the clicker clutch zone; basic staff passes with 0 clicks.
        const hybridMage = buildHybridMage(10, 9, 7);
        const nakedHybridNoClick = evaluateEffortAttempt(mission, [hybridMage], 0);
        const nakedHybridMaxClick = evaluateEffortAttempt(mission, [hybridMage], 25);
        expect(nakedHybridNoClick.won).toBe(false);
        expect(nakedHybridNoClick.winnableWithClicks).toBe(true);
        expect(nakedHybridMaxClick.won).toBe(true);

        const gearedHybrid = buildHybridMage(10, 9, 7);
        gearedHybrid.stats.magic += 5;
        const gearedHybridEval = evaluateEffortAttempt(mission, [gearedHybrid], 0);
        expect(gearedHybridEval.won).toBe(true);
        expect(gearedHybridEval.party.totalScore).toBeLessThan(pureEval.party.totalScore);

        // 3. Pure Lv.20 Soldier -> wrong stats, cannot cheese even with max clicks.
        const pureSoldier = characterGenerator({
            job: SOLDIER_JOB,
            level: 20,
            id: 'pure_soldier',
            name: 'Pure Soldier',
            jobLevel: 7,
            hand: ITEMS.sword,
            armor: ITEMS.iron_chestplate,
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const soldierMaxClick = evaluateEffortAttempt(mission, [pureSoldier], 25);
        expect(soldierMaxClick.won).toBe(false);
        expect(soldierMaxClick.winnableWithClicks).toBe(false);
    });

    test('stat profiles rank the right specialists highest for Pursuit, Heavy Lift, and Arcane Research', () => {
        const pirate = characterGenerator({
            job: PIRATE_JOB,
            level: 25,
            jobLevel: 7,
            id: 'p_25',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const archer = characterGenerator({
            job: ARCHER_JOB,
            level: 25,
            jobLevel: 7,
            id: 'a_25',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const soldier = characterGenerator({
            job: SOLDIER_JOB,
            level: 25,
            jobLevel: 7,
            id: 's_25',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const mage = characterGenerator({
            job: MAGE_JOB,
            level: 25,
            jobLevel: 7,
            id: 'm_25',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });

        expect(scoreCharacterEffort(pirate, EFFORT_TYPE_ID.PURSUIT).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(mage, EFFORT_TYPE_ID.PURSUIT).totalScore);
        expect(scoreCharacterEffort(archer, EFFORT_TYPE_ID.PURSUIT).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(mage, EFFORT_TYPE_ID.PURSUIT).totalScore);

        expect(scoreCharacterEffort(soldier, EFFORT_TYPE_ID.HEAVY_LIFT).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(mage, EFFORT_TYPE_ID.HEAVY_LIFT).totalScore);
        expect(scoreCharacterEffort(pirate, EFFORT_TYPE_ID.HEAVY_LIFT).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(mage, EFFORT_TYPE_ID.HEAVY_LIFT).totalScore);

        expect(scoreCharacterEffort(mage, EFFORT_TYPE_ID.ARCANE_RESEARCH).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(soldier, EFFORT_TYPE_ID.ARCANE_RESEARCH).totalScore * 2);
        expect(scoreCharacterEffort(mage, EFFORT_TYPE_ID.ARCANE_RESEARCH).totalScore)
            .toBeGreaterThan(scoreCharacterEffort(pirate, EFFORT_TYPE_ID.ARCANE_RESEARCH).totalScore * 1.5);
    });

    test('multi-participant handicap reduces added difficulty per extra slot with a (difficulty - 25%) floor', () => {
        expect(EFFORT_MULTI_SLOT_HANDICAP.step).toBe(0.08);
        expect(EFFORT_MULTI_SLOT_HANDICAP.maxReduction).toBe(0.25);

        // Example: base 60% -> [60%, 52%, 44%, 36%, 35%, 35%] (floor = 60% - 25% = 35%).
        const ratios60 = calculateSlotDifficultyRatios(0.60, 6);
        expect(ratios60).toEqual([0.60, 0.52, 0.44, 0.36, 0.35, 0.35]);

        // Standard 70% across 4 slots -> [70%, 62%, 54%, 46%] (sum 2.32, avg 58% vs 70% linear).
        const mission1 = createEffortMission({
            id: 'arcane_1',
            title: 'Arcane 1 PJ',
            type: EFFORT_TYPE_ID.ARCANE_RESEARCH,
            level: 20,
            maxParticipants: 1,
            difficulty: EFFORT_DIFFICULTY_ID.STANDARD,
        });
        const mission4 = createEffortMission({
            id: 'arcane_4',
            title: 'Arcane 4 PJ',
            type: EFFORT_TYPE_ID.ARCANE_RESEARCH,
            level: 20,
            maxParticipants: 4,
            difficulty: EFFORT_DIFFICULTY_ID.STANDARD,
        });

        expect(mission4.slotDifficultyRatios).toEqual([0.70, 0.62, 0.54, 0.46]);
        expect(mission4.totalDifficultyMultiplier).toBeCloseTo(2.32, 4);
        expect(mission4.effectiveDifficultyRatio).toBeCloseTo(0.58, 4);
        expect(mission4.targetEffort).toBeGreaterThan(mission1.targetEffort);
        expect(mission4.targetEffort).toBeLessThan(mission1.targetEffort * 4);
        expect(mission4.targetEffort).toBeCloseTo(mission4.benchmark.pureCharacterPower * 2.32, 1);
    });

    test('multi-participant mission applies handicap cleanly and rejects oversized parties', () => {
        const twoSlotMission = createEffortMission({
            id: 'boulder_push',
            title: 'Move the Fallen Pillar',
            type: EFFORT_TYPE_ID.HEAVY_LIFT,
            level: 20,
            maxParticipants: 2,
        });

        expect(twoSlotMission.purePartyPower).toBeCloseTo(
            twoSlotMission.benchmark.pureCharacterPower * 2,
            1,
        );
        expect(twoSlotMission.slotDifficultyRatios).toEqual([0.70, 0.62]);
        expect(twoSlotMission.targetEffort).toBeCloseTo(
            twoSlotMission.benchmark.pureCharacterPower * 1.32,
            1,
        );

        const s1 = characterGenerator({
            job: SOLDIER_JOB,
            level: 20,
            jobLevel: 7,
            id: 's1',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const s2 = characterGenerator({
            job: SOLDIER_JOB,
            level: 20,
            jobLevel: 7,
            id: 's2',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const s3 = characterGenerator({
            job: SOLDIER_JOB,
            level: 20,
            jobLevel: 7,
            id: 's3',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });

        expect(evaluateEffortAttempt(twoSlotMission, [s1], 25).won).toBe(false);
        expect(evaluateEffortAttempt(twoSlotMission, [s1, s2], 0).won).toBe(true);
        expect(() => evaluateEffortAttempt(twoSlotMission, [s1, s2, s3], 0)).toThrow();
    });
});

describe('Effort missions — core click delta points & 100-tick EffortRun', () => {
    test('click bonus & per-click deltas are logarithmic, scale character power only, and cap at +20%', () => {
        const b0 = calculateClickBonusRatio(0, DEFAULT_EFFORT_CLICKER);
        const b5 = calculateClickBonusRatio(5, DEFAULT_EFFORT_CLICKER);
        const b10 = calculateClickBonusRatio(10, DEFAULT_EFFORT_CLICKER);
        const b15 = calculateClickBonusRatio(15, DEFAULT_EFFORT_CLICKER);
        const b25 = calculateClickBonusRatio(25, DEFAULT_EFFORT_CLICKER);
        const b100 = calculateClickBonusRatio(100, DEFAULT_EFFORT_CLICKER);

        expect(b0).toBe(0);
        expect(b5).toBeGreaterThan(0);
        expect(b10).toBeGreaterThan(b5);
        expect(b15).toBeGreaterThan(b10);
        expect(b25).toBeCloseTo(0.20, 6);
        expect(b100).toBeCloseTo(0.20, 6);
        expect(b10 - b0).toBeGreaterThan(b25 - b15);
        expect(calculateClickBonusRatio(25, { ...DEFAULT_EFFORT_CLICKER, enabled: false })).toBe(0);

        // Per-click deltas decrease strictly and sum closely to +20% of partyPower.
        const partyPower = 100;
        let deltaSum = 0;
        let prevDelta = Number.POSITIVE_INFINITY;
        for (let click = 1; click <= 25; click += 1) {
            const delta = calculateClickDeltaPoints(partyPower, click, DEFAULT_EFFORT_CLICKER);
            expect(delta).toBeGreaterThan(0);
            expect(delta).toBeLessThanOrEqual(prevDelta);
            deltaSum += delta;
            prevDelta = delta;
        }
        expect(deltaSum).toBeCloseTo(calculateClickBonusPoints(partyPower, 25, DEFAULT_EFFORT_CLICKER), 0);
        expect(calculateClickDeltaPoints(partyPower, 26, DEFAULT_EFFORT_CLICKER)).toBe(0);
    });

    test('click bonus multiplies character power, NOT mission targetEffort', () => {
        const mission = createEffortMission({
            id: 'click_scale_check',
            title: 'Click Scaling Check',
            type: EFFORT_TYPE_ID.ARCANE_RESEARCH,
            level: 20,
            maxParticipants: 1,
        });
        const weakChar = characterGenerator({
            job: SOLDIER_JOB,
            level: 10,
            id: 'weak_char',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });

        const result = evaluateEffortAttempt(mission, [weakChar], 25);
        expect(result.clickBonusPoints).toBeCloseTo(result.party.totalScore * 0.20, 1);
        expect(result.clickBonusPoints).toBeLessThan(mission.targetEffort * 0.20);
    });

    test('EffortRun progresses over 100 ticks, adds click points immediately, and fires onWin/onFail once', () => {
        const missionWins: EffortOutcome[] = [];
        const missionFails: EffortOutcome[] = [];
        const mission = createEffortMission({
            id: 'chase_thief',
            title: 'Catch the Pickpocket',
            type: EFFORT_TYPE_ID.PURSUIT,
            level: 20,
            maxParticipants: 1,
            expectedJobLevel: 7,
            itemWeightPerSlot: 5,
            clicker: { durationSec: 4, totalTicks: 100, minClicks: 10, maxClicks: 25, maxBonusRatio: 0.20 },
            onWin: (outcome) => missionWins.push(outcome),
            onFail: (outcome) => missionFails.push(outcome),
        });

        expect(mission.tickIntervalMs).toBe(40);

        const runner = characterGenerator({
            job: ARCHER_JOB,
            level: 15,
            jobLevel: 4,
            id: 'runner_15',
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });

        // Run A: 100 ticks with 0 clicks -> loses at tick 100 and fires onFail once.
        const runAFails: EffortOutcome[] = [];
        const runLoss = createEffortRun(mission, [runner], {
            onFail: (outcome) => runAFails.push(outcome),
        });
        expect(runLoss.snapshot().status).toBe('idle');
        expect(runLoss.registerClick().applied).toBe(false);

        runLoss.start();
        for (let tick = 0; tick < 100; tick += 1) {
            runLoss.advanceTick();
        }
        // Extra ticks/clicks after resolution are ignored and never re-fire callbacks.
        runLoss.advanceTick();
        expect(runLoss.registerClick().applied).toBe(false);

        const lossSnap = runLoss.snapshot();
        expect(lossSnap.status).toBe('lost');
        expect(lossSnap.currentTick).toBe(100);
        expect(lossSnap.remainingTicks).toBe(0);
        expect(lossSnap.basePoints).toBeCloseTo(lossSnap.partyPower, 1);
        expect(lossSnap.clickBonusPoints).toBe(0);
        expect(lossSnap.progress).toBeLessThan(1);
        expect(missionFails).toHaveLength(1);
        expect(runAFails).toHaveLength(1);
        expect(runAFails[0].ticksElapsed).toBe(100);

        // Run B: clicking at tick 0 immediately surges progress, and 20 clicks across 100 ticks wins!
        const runBWins: EffortOutcome[] = [];
        const runWin = createEffortRun(mission, [runner], {
            onWin: (outcome) => runBWins.push(outcome),
        });
        runWin.start();
        const firstClick = runWin.registerClick();
        expect(firstClick.applied).toBe(true);
        expect(firstClick.deltaPoints).toBeGreaterThan(0);
        expect(firstClick.snapshot.currentTick).toBe(0);
        expect(firstClick.snapshot.clickBonusPoints).toBeCloseTo(firstClick.deltaPoints, 2);
        expect(firstClick.snapshot.progress).toBeGreaterThan(0);

        // Spread 19 more clicks across the 100 ticks (1 click every 5 ticks).
        for (let step = 0; step < 19; step += 1) {
            runWin.advanceTicks(5);
            runWin.registerClick();
        }
        runWin.advanceTicks(5);

        const winSnap = runWin.snapshot();
        expect(winSnap.status).toBe('won');
        expect(winSnap.progress).toBe(1);
        expect(winSnap.currentTick).toBeLessThanOrEqual(100);
        expect(winSnap.totalPoints).toBeGreaterThanOrEqual(mission.targetEffort);
        expect(missionWins).toHaveLength(1);
        expect(runBWins).toHaveLength(1);
        expect(runBWins[0].status).toBe('won');
        expect(runBWins[0].clicks).toBe(winSnap.clicks);

        // Run C: strong specialist calling advanceTicks(100) stops on the exact early winning tick.
        const fastPirate = characterGenerator({
            job: PIRATE_JOB,
            level: 25,
            jobLevel: 7,
            id: 'fast_pirate',
            hand: ITEMS.knife,
            accessories: [ITEMS.swift_ring],
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
        const runFast = createEffortRun(mission, [fastPirate]);
        runFast.start();
        const fastSnap = runFast.advanceTicks(100);
        expect(fastSnap.status).toBe('won');
        expect(fastSnap.currentTick).toBeLessThan(100);
        expect(fastSnap.clicks).toBe(0);
        expect(missionWins).toHaveLength(2);
    });

    test('EFFORT_PROFILES exposes all three requested archetypes', () => {
        expect(EFFORT_PROFILES[EFFORT_TYPE_ID.PURSUIT]).toBeDefined();
        expect(EFFORT_PROFILES[EFFORT_TYPE_ID.HEAVY_LIFT]).toBeDefined();
        expect(EFFORT_PROFILES[EFFORT_TYPE_ID.ARCANE_RESEARCH]).toBeDefined();
    });
});
