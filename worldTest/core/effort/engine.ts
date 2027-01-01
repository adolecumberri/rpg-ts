import type { Character } from '../../../src';
import {
    calculateClickBonusPoints,
    calculateClickBonusRatio,
    calculateClickDeltaPoints,
    scorePartyEffort,
} from './calculator';
import type {
    EffortCallbacks,
    EffortClickResult,
    EffortEvaluation,
    EffortMission,
    EffortOutcome,
    EffortRunSnapshot,
    EffortRunStatus,
    EffortTerminalStatus,
    PartyEffortScore,
} from './types';

function round2(value: number): number {
    return Math.round(value * 100) / 100;
}

function round4(value: number): number {
    return Math.round(value * 10000) / 10000;
}

function clamp01(value: number): number {
    return Math.min(1, Math.max(0, value));
}

function assertParticipantCount(mission: EffortMission, participants: readonly Character[]): void {
    if (participants.length > mission.maxParticipants) {
        throw new Error(
            `Effort mission "${mission.id}" accepts at most ${mission.maxParticipants} participant(s), ` +
            `received ${participants.length}.`,
        );
    }
}

/**
 * Pure, stateless evaluation of an Effort mission attempt for a party and click count.
 * Click bonuses strictly scale the participating characters' own power, never the mission target.
 */
export function evaluateEffortAttempt(
    mission: EffortMission,
    participants: readonly Character[],
    clicks = 0,
): EffortEvaluation {
    assertParticipantCount(mission, participants);

    const party = scorePartyEffort(participants, mission.profile);
    const safeClicks = Math.max(0, Math.floor(clicks));
    const clickBonusRatio = calculateClickBonusRatio(safeClicks, mission.clicker);
    const clickBonusPoints = calculateClickBonusPoints(party.totalScore, safeClicks, mission.clicker);
    const effectivePower = round2(party.totalScore + clickBonusPoints);
    const powerRatio = mission.targetEffort > 0 ? round4(effectivePower / mission.targetEffort) : 1;
    const purePowerShare = mission.purePartyPower > 0 ? round4(party.totalScore / mission.purePartyPower) : 0;

    const maxClickRatio = mission.clicker.enabled ? mission.clicker.maxBonusRatio : 0;
    const maxEffectivePower = round2(party.totalScore * (1 + maxClickRatio));

    return {
        missionId: mission.id,
        won: effectivePower >= mission.targetEffort,
        party,
        clicks: safeClicks,
        clickBonusRatio: round4(clickBonusRatio),
        clickBonusPoints,
        effectivePower,
        targetEffort: mission.targetEffort,
        powerRatio,
        purePowerShare,
        passesWithoutClicks: party.totalScore >= mission.targetEffort,
        winnableWithClicks: maxEffectivePower >= mission.targetEffort,
    };
}

/**
 * Stateful, UI-agnostic 100-tick runtime for an Effort mission.
 *
 * - Each tick (`1..totalTicks`) adds `partyPower / totalTicks` base effort.
 * - Each UI click calls `registerClick()`; core calculates the exact logarithmic
 *   bonus points from `partyPower` and adds them immediately.
 * - Fires mission-level and run-level `onWin` / `onFail` callbacks at most once.
 */
export class EffortRun {
    readonly mission: EffortMission;
    readonly party: PartyEffortScore;
    private readonly participantCount: number;
    private readonly callbacks: EffortCallbacks;
    private status: EffortRunStatus = 'idle';
    private currentTick = 0;
    private clicks = 0;
    private resolved = false;

    constructor(
        mission: EffortMission,
        participants: readonly Character[],
        callbacks: EffortCallbacks = {},
    ) {
        assertParticipantCount(mission, participants);
        this.mission = mission;
        this.participantCount = participants.length;
        this.party = scorePartyEffort(participants, mission.profile);
        this.callbacks = callbacks;
    }

    /** Begins the timed effort window. No-op if already started or finished. */
    start(): EffortRunSnapshot {
        if (this.status === 'idle') {
            this.status = 'running';
        }
        return this.snapshot();
    }

    /**
     * Pure UI entry point for a player click/tap during the active window.
     * Core computes the marginal logarithmic bonus points from the party's own power.
     */
    registerClick(): EffortClickResult {
        if (this.status !== 'running' || !this.mission.clicker.enabled) {
            return { applied: false, deltaPoints: 0, snapshot: this.snapshot() };
        }

        this.clicks += 1;
        const deltaPoints = calculateClickDeltaPoints(
            this.party.totalScore,
            this.clicks,
            this.mission.clicker,
        );

        const { totalPoints } = this.computePoints();
        if (totalPoints >= this.mission.targetEffort) {
            this.resolve('won');
        }

        return {
            applied: true,
            deltaPoints,
            snapshot: this.snapshot(),
        };
    }

    /** Advances progression by 1 discrete tick (out of `totalTicks`, default 100). */
    advanceTick(): EffortRunSnapshot {
        return this.advanceTicks(1);
    }

    /**
     * Advances progression by `count` discrete ticks, stopping immediately
     * on the exact tick where the mission wins or reaches `totalTicks`.
     */
    advanceTicks(count: number): EffortRunSnapshot {
        if (!Number.isInteger(count) || count < 1) {
            throw new Error('EffortRun.advanceTicks count must be a positive integer.');
        }
        if (this.status !== 'running') {
            return this.snapshot();
        }

        const totalTicks = this.mission.clicker.totalTicks;
        for (let step = 0; step < count; step += 1) {
            if (this.status !== 'running') break;

            this.currentTick = Math.min(totalTicks, this.currentTick + 1);
            const { totalPoints } = this.computePoints();

            if (totalPoints >= this.mission.targetEffort) {
                this.resolve('won');
                break;
            }
            if (this.currentTick >= totalTicks) {
                this.resolve('lost');
                break;
            }
        }

        return this.snapshot();
    }

    /** Returns an immutable snapshot of the run state for UI or tests. */
    snapshot(): EffortRunSnapshot {
        const totalTicks = this.mission.clicker.totalTicks;
        const durationSec = this.mission.clicker.durationSec;
        const elapsedSec = round4((this.currentTick / totalTicks) * durationSec);
        const {
            pointsPerTick,
            basePoints,
            clickBonusRatio,
            clickBonusPoints,
            totalPoints,
            projectedTotalPoints,
            powerRatio,
            progress,
        } = this.computePoints();

        return {
            missionId: this.mission.id,
            status: this.status,
            currentTick: this.currentTick,
            totalTicks,
            remainingTicks: Math.max(0, totalTicks - this.currentTick),
            tickIntervalMs: this.mission.tickIntervalMs,
            elapsedSec,
            remainingSec: round4(Math.max(0, durationSec - elapsedSec)),
            durationSec,
            clicks: this.clicks,
            partyPower: this.party.totalScore,
            pointsPerTick,
            basePoints,
            clickBonusRatio: round4(clickBonusRatio),
            clickBonusPoints,
            totalPoints,
            projectedTotalPoints,
            targetEffort: this.mission.targetEffort,
            powerRatio,
            progress,
            participantCount: this.participantCount,
            maxParticipants: this.mission.maxParticipants,
        };
    }

    private computePoints(): {
        pointsPerTick: number;
        basePoints: number;
        clickBonusRatio: number;
        clickBonusPoints: number;
        totalPoints: number;
        projectedTotalPoints: number;
        powerRatio: number;
        progress: number;
        } {
        const totalTicks = this.mission.clicker.totalTicks;
        const partyPower = this.party.totalScore;
        const pointsPerTick = round4(partyPower / totalTicks);
        const basePoints = round2(partyPower * (this.currentTick / totalTicks));
        const clickBonusRatio = calculateClickBonusRatio(this.clicks, this.mission.clicker);
        const clickBonusPoints = calculateClickBonusPoints(partyPower, this.clicks, this.mission.clicker);
        const totalPoints = round2(basePoints + clickBonusPoints);
        const projectedTotalPoints = round2(partyPower + clickBonusPoints);
        const target = this.mission.targetEffort;
        const powerRatio = target > 0 ? round4(totalPoints / target) : 1;
        const progress = this.status === 'won' ? 1 : round4(clamp01(target > 0 ? totalPoints / target : 1));

        return {
            pointsPerTick,
            basePoints,
            clickBonusRatio,
            clickBonusPoints,
            totalPoints,
            projectedTotalPoints,
            powerRatio,
            progress,
        };
    }

    private resolve(outcomeStatus: EffortTerminalStatus): void {
        if (this.resolved) return;
        this.resolved = true;
        this.status = outcomeStatus;

        const {
            basePoints,
            clickBonusRatio,
            clickBonusPoints,
            totalPoints,
            powerRatio,
        } = this.computePoints();

        const outcome: EffortOutcome = {
            mission: this.mission,
            status: outcomeStatus,
            party: this.party,
            clicks: this.clicks,
            ticksElapsed: this.currentTick,
            totalTicks: this.mission.clicker.totalTicks,
            basePoints,
            clickBonusPoints,
            totalPoints,
            targetEffort: this.mission.targetEffort,
            powerRatio,
            clickBonusRatio: round4(clickBonusRatio),
        };

        if (outcomeStatus === 'won') {
            this.mission.onWin?.(outcome);
            this.callbacks.onWin?.(outcome);
        } else {
            this.mission.onFail?.(outcome);
            this.callbacks.onFail?.(outcome);
        }
    }
}

/** Convenience factory matching the functional style of the rest of core. */
export function createEffortRun(
    mission: EffortMission,
    participants: readonly Character[],
    callbacks?: EffortCallbacks,
): EffortRun {
    return new EffortRun(mission, participants, callbacks);
}
