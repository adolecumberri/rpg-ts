import type { IntervalActionRecord } from '../../../src';
import type { DamageKindTotals } from '../damage/kinds';

export type { DamageKindTotals } from '../damage/kinds';
export { kindTotalsOfBreakdown } from '../damage/kinds';

// Structural event view: the tracker does not need the combat class.
type TrackableEvent = {
    kind?: string;
    tick?: number;
    actorId: string;
    targetId: string;
    damage: number;
    damageByKind?: Partial<DamageKindTotals>;
    reflect?: number;
    reflectByKind?: Partial<DamageKindTotals>;
    heal?: number;
    effects?: Array<{
        targetId: string;
        damage: number;
        heal: number;
        byKind?: Partial<DamageKindTotals>;
        barrierAbsorbed?: number;
        lifesteal?: number;
        absorption?: number;
    }>;
    barrierAbsorbed?: number;
    lifesteal?: number;
    absorption?: number;
    kills?: { targetId: string; killerId: string }[];
    targetHpAfter?: number;
    targetAlive?: boolean;
    skillId?: string;
    targetIds?: string[];
    affinityXpGained?: number;
};

export type BattleFighterStats = {
    damageDealt: DamageKindTotals;
    damageReceived: DamageKindTotals;
    healingGiven: number;
    healingReceived: number;
    barrierAbsorbed: number;
    kills: number;
    affinityXpAccumulated: number;
};

export type BattleReport = Array<{
    id: string;
    stats: BattleFighterStats;
}>;

function emptyTotals(): DamageKindTotals {
    return { physical: 0, magical: 0, true: 0 };
}

function emptyStats(): BattleFighterStats {
    return {
        damageDealt: emptyTotals(),
        damageReceived: emptyTotals(),
        healingGiven: 0,
        healingReceived: 0,
        barrierAbsorbed: 0,
        kills: 0,
        affinityXpAccumulated: 0,
    };
}

export class BattleTracker {
    private stats = new Map<string, BattleFighterStats>();

    private of(id: string): BattleFighterStats {
        let entry = this.stats.get(id);
        if (!entry) {
            entry = emptyStats();
            this.stats.set(id, entry);
        }
        return entry;
    }

    private add(target: DamageKindTotals, byKind: Partial<DamageKindTotals> | undefined, fallback: number): void {
        if (byKind) {
            target.physical += byKind.physical ?? 0;
            target.magical += byKind.magical ?? 0;
            target.true += byKind.true ?? 0;
        } else {
            target.physical += fallback;
        }
    }

    /** Records applied damage: dealt by the actor, received by the target. */
    recordHit(actorId: string, targetId: string, damage: number, byKind?: Partial<DamageKindTotals>): void {
        if (damage <= 0) return;
        this.add(this.of(actorId).damageDealt, byKind, damage);
        this.add(this.of(targetId).damageReceived, byKind, damage);
    }

    /** Records a heal: given by the actor, received by the target. */
    recordHeal(actorId: string, targetId: string, amount: number): void {
        if (amount <= 0) return;
        this.of(actorId).healingGiven += amount;
        this.of(targetId).healingReceived += amount;
    }

    recordKill(actorId: string): void {
        this.of(actorId).kills += 1;
    }

    recordBarrier(targetId: string, amount: number): void {
        if (amount <= 0) return;
        this.of(targetId).barrierAbsorbed += amount;
    }

    recordAffinityXp(actorId: string, amount: number): void {
        if (amount <= 0) return;
        this.of(actorId).affinityXpAccumulated += amount;
    }

    statsOf(id: string): BattleFighterStats {
        return this.of(id);
    }

    /** The full report, one entry per fighter (first-seen order). */
    report(): BattleReport {
        return Array.from(this.stats.entries()).map(([id, stats]) => ({
            id,
            stats: {
                damageDealt: { ...stats.damageDealt },
                damageReceived: { ...stats.damageReceived },
                healingGiven: stats.healingGiven,
                healingReceived: stats.healingReceived,
                barrierAbsorbed: stats.barrierAbsorbed,
                kills: stats.kills,
                affinityXpAccumulated: stats.affinityXpAccumulated,
            },
        }));
    }

    reset(): void {
        this.stats.clear();
    }
}

/** Feeds one tick-engine action record into the tracker. */
export function trackIntervalRecord(tracker: BattleTracker, record: IntervalActionRecord): void {
    if (record.healSelf && record.healSelf > 0) {
        tracker.recordHeal(record.actorId, record.actorId, record.healSelf);
    }
    if (record.damage > 0) {
        tracker.recordHit(record.actorId, record.targetId, record.damage, record.damageByKind);
    }
    if (record.reflect && record.reflect > 0) {
        tracker.recordHit(record.targetId, record.actorId, record.reflect, record.reflectByKind);
    }
}

/** Feeds one hybrid engine event into the tracker. */
export function trackHybridEvent(tracker: BattleTracker, event: TrackableEvent): void {
    if (event.effects && event.effects.length > 0) {
        for (const effect of event.effects) {
            if (effect.damage > 0) {
                tracker.recordHit(event.actorId, effect.targetId, effect.damage, effect.byKind);
            }
            if (effect.heal > 0) {
                tracker.recordHeal(event.actorId, effect.targetId, effect.heal);
            }
            if (effect.barrierAbsorbed && effect.barrierAbsorbed > 0) {
                tracker.recordBarrier(effect.targetId, effect.barrierAbsorbed);
            }
            if (effect.lifesteal && effect.lifesteal > 0) {
                tracker.recordHeal(event.actorId, event.actorId, effect.lifesteal);
            }
            if (effect.absorption && effect.absorption > 0) {
                tracker.recordHeal(effect.targetId, effect.targetId, effect.absorption);
            }
        }
    } else {
        if (event.damage > 0) {
            tracker.recordHit(event.actorId, event.targetId, event.damage, event.damageByKind);
        }
        if (event.heal && event.heal > 0) {
            tracker.recordHeal(event.actorId, event.targetId, event.heal);
        }
        if (event.barrierAbsorbed && event.barrierAbsorbed > 0) {
            tracker.recordBarrier(event.targetId, event.barrierAbsorbed);
        }
        if (event.lifesteal && event.lifesteal > 0) {
            tracker.recordHeal(event.actorId, event.actorId, event.lifesteal);
        }
        if (event.absorption && event.absorption > 0) {
            tracker.recordHeal(event.targetId, event.targetId, event.absorption);
        }
    }
    if (event.reflect && event.reflect > 0) {
        tracker.recordHit(event.targetId, event.actorId, event.reflect, event.reflectByKind);
    }
    for (const kill of event.kills ?? []) {
        tracker.recordKill(kill.killerId);
    }
    if (event.affinityXpGained && event.affinityXpGained > 0) {
        tracker.recordAffinityXp(event.actorId, event.affinityXpGained);
    }
}
