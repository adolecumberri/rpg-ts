import { TRAVEL_ENCOUNTER_RATIOS } from '../../config/travelEncounter';
import type { TravelEncounterRatios } from '../../config/travelEncounter';
import { MarbleBag } from '../../random/marbleBag';
import type { MarbleEntry } from '../../random/marbleBag';

export const TRAVEL_BAG_TIERS = ['common', 'rare', 'very_rare', 'unique'] as const;
export type TravelBagTier = (typeof TRAVEL_BAG_TIERS)[number];
export type TravelEncounterRarity = TravelBagTier | 'none';

export type MarbleEventLike = {
    id: string;
    title?: string;
    rarity?: TravelBagTier;
    appearances?: number;
    placeIds?: string[];
};

/**
 * The outside-mission travel roll.
 * Odds come from TRAVEL_ENCOUNTER_RATIOS (unique -> very_rare -> rare -> common -> none).
 */
export function rollTravelEncounter(
    random: () => number,
    ratios: TravelEncounterRatios = TRAVEL_ENCOUNTER_RATIOS,
): TravelEncounterRarity {
    const roll = random();
    let threshold = ratios.unique;
    if (roll < threshold) return 'unique';
    threshold += ratios.very_rare;
    if (roll < threshold) return 'very_rare';
    threshold += ratios.rare;
    if (roll < threshold) return 'rare';
    threshold += ratios.common;
    if (roll < threshold) return 'common';
    return 'none';
}

/**
 * A bag of authored encounters for one rarity. Kept for backward compatibility
 * with any direct consumers/tests.
 */
export class EncounterBag<T> {
    private entries: T[];
    private readonly initial: T[];

    constructor(entries: T[], private readonly random: () => number = Math.random) {
        this.initial = [...entries];
        this.entries = [...entries];
    }

    draw(): T | undefined {
        if (this.entries.length === 0) return undefined;
        const index = Math.min(
            this.entries.length - 1,
            Math.floor(this.random() * this.entries.length),
        );
        return this.entries.splice(index, 1)[0];
    }

    remaining(): number {
        return this.entries.length;
    }

    reset(): void {
        this.entries = [...this.initial];
    }
}

export type TravelPick<T> = {
    rarity: TravelEncounterRarity;
    entry?: T;
};

export type MarbleBagEntrySnapshot<T> = {
    item: T;
    authored: number;
    remaining: number;
    drawn: number;
};

export type MarbleBagTierSnapshot<T> = {
    tier: TravelBagTier;
    name: string;
    refill: boolean;
    dropChancePercent: number;
    remaining: number;
    total: number;
    drawCount: number;
    refillCount: number;
    entries: MarbleBagEntrySnapshot<T>[];
};

const TIER_LABEL: Record<TravelBagTier, string> = {
    common: 'Common Bag',
    rare: 'Rare Bag',
    very_rare: 'Very Rare Bag',
    unique: 'Unique Bag',
};

function appearancesOf(item: unknown): number {
    const raw = (item as MarbleEventLike | undefined)?.appearances;
    return Number.isInteger(raw) && raw !== undefined && raw >= 1 ? raw : 1;
}

function matchesPlace(item: unknown, placeId?: string): boolean {
    if (!placeId) return true;
    const placeIds = (item as MarbleEventLike | undefined)?.placeIds;
    if (!placeIds || placeIds.length === 0) return true;
    return placeIds.indexOf(placeId) !== -1;
}

function toMarbleEntries<T>(items: readonly T[]): MarbleEntry<T>[] {
    return items.map((item) => ({
        item,
        label: (item as MarbleEventLike | undefined)?.id,
        weight: appearancesOf(item),
    }));
}

/**
 * Four-tier marble bag picker (`common`, `rare`, `very_rare`, `unique`).
 * - `common`, `rare`, `very_rare` auto-refill when emptied and refresh on new days.
 * - `unique` has `refill: false` and never refreshes once its appearances are exhausted.
 * Supports place-scoped events (`placeIds`) and runtime event registration (e.g. from travel missions).
 */
export class TravelEncounterPicker<T> {
    private readonly bags: Record<TravelBagTier, MarbleBag<T>>;
    private lastDay: number | null = null;

    constructor(
        commonOrBuckets: T[] | Partial<Record<TravelBagTier, T[]>>,
        rareOrRandom?: T[] | (() => number),
        private readonly random: () => number = Math.random,
    ) {
        let buckets: Record<TravelBagTier, T[]>;
        let rng: () => number;
        if (Array.isArray(commonOrBuckets)) {
            buckets = {
                common: commonOrBuckets,
                rare: Array.isArray(rareOrRandom) ? rareOrRandom : [],
                very_rare: [],
                unique: [],
            };
            rng = typeof rareOrRandom === 'function' ? rareOrRandom : random;
        } else {
            buckets = {
                common: commonOrBuckets.common ?? [],
                rare: commonOrBuckets.rare ?? [],
                very_rare: commonOrBuckets.very_rare ?? [],
                unique: commonOrBuckets.unique ?? [],
            };
            rng = typeof rareOrRandom === 'function' ? rareOrRandom : random;
        }
        this.random = rng;
        this.bags = {
            common: new MarbleBag<T>(toMarbleEntries(buckets.common), {
                name: TIER_LABEL.common,
                refill: true,
                rng,
            }),
            rare: new MarbleBag<T>(toMarbleEntries(buckets.rare), {
                name: TIER_LABEL.rare,
                refill: true,
                rng,
            }),
            very_rare: new MarbleBag<T>(toMarbleEntries(buckets.very_rare), {
                name: TIER_LABEL.very_rare,
                refill: true,
                rng,
            }),
            unique: new MarbleBag<T>(toMarbleEntries(buckets.unique), {
                name: TIER_LABEL.unique,
                refill: false,
                rng,
            }),
        };
    }

    /** Direct read access to one tier's MarbleBag. */
    bagOf(tier: TravelBagTier): MarbleBag<T> {
        return this.bags[tier];
    }

    /** Registers a runtime event (e.g. from a travel mission for a specific place) into its bag. */
    addEvent(tier: TravelBagTier, item: T): boolean {
        const bag = this.bags[tier];
        const id = (item as MarbleEventLike | undefined)?.id;
        if (id) {
            const exists = bag.entries.some(
                (entry) => 'item' in entry && (entry.item as MarbleEventLike | undefined)?.id === id,
            );
            if (exists) return false;
        }
        bag.addEntry({
            item,
            label: id,
            weight: appearancesOf(item),
        });
        return true;
    }

    /** Draws one marble directly from the chosen tier, optionally filtered to a place. */
    drawFromTier(tier: TravelBagTier, placeId?: string): T | undefined {
        const bag = this.bags[tier];
        if (!placeId) return bag.draw();
        return bag.drawWhere((item) => matchesPlace(item, placeId));
    }

    /** Resets one bag back to its authored appearances (for dev testing or daily refresh). */
    resetBag(tier: TravelBagTier): void {
        this.bags[tier].reset();
    }

    /** Daily travel roll across all 4 marble bags. Unique marbles are never refilled on day rollover. */
    pick(day: number, placeId?: string): TravelPick<T> {
        if (this.lastDay !== day) {
            this.lastDay = day;
            this.bags.common.reset();
            this.bags.rare.reset();
            this.bags.very_rare.reset();
        }
        const rarity = rollTravelEncounter(this.random);
        if (rarity === 'none') return { rarity };
        const entry = this.drawFromTier(rarity, placeId);
        return { rarity: entry === undefined ? 'none' : rarity, entry };
    }

    /** Live read-only inspection snapshot for all 4 marble bags (optionally filtered to one place). */
    snapshot(
        placeId?: string,
        ratios: TravelEncounterRatios = TRAVEL_ENCOUNTER_RATIOS,
    ): MarbleBagTierSnapshot<T>[] {
        return TRAVEL_BAG_TIERS.map((tier) => {
            const bag = this.bags[tier];
            const remainingCounts = new Map<T, number>();
            for (const entry of bag.currentMarbles) {
                if ('item' in entry) {
                    remainingCounts.set(entry.item, (remainingCounts.get(entry.item) ?? 0) + 1);
                }
            }
            const entries: MarbleBagEntrySnapshot<T>[] = [];
            for (const entry of bag.entries) {
                if (!('item' in entry)) continue;
                if (!matchesPlace(entry.item, placeId)) continue;
                const authored = entry.weight ?? 1;
                const remaining = remainingCounts.get(entry.item) ?? 0;
                entries.push({
                    item: entry.item,
                    authored,
                    remaining,
                    drawn: Math.max(0, authored - remaining),
                });
            }
            const total = entries.reduce((sum, entry) => sum + entry.authored, 0);
            const remaining = entries.reduce((sum, entry) => sum + entry.remaining, 0);
            return {
                tier,
                name: bag.name,
                refill: bag.refill,
                dropChancePercent: Math.round(ratios[tier] * 100),
                remaining,
                total,
                drawCount: bag.drawCount,
                refillCount: bag.refillCount,
                entries,
            };
        });
    }
}
