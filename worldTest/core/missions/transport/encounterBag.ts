import { TRAVEL_ENCOUNTER_RATIOS } from '../../config/travelEncounter';
import type { TravelEncounterRatios } from '../../config/travelEncounter';

export type TravelEncounterRarity = 'rare' | 'common' | 'none';

/**
 * The outside-mission travel roll. A normal travel can produce nothing
 * (75%), a common encounter (20%) or a rare encounter (5%).
 */
export function rollTravelEncounter(
    random: () => number,
    ratios: TravelEncounterRatios = TRAVEL_ENCOUNTER_RATIOS,
): TravelEncounterRarity {
    const roll = random();
    if (roll < ratios.rare) return 'rare';
    if (roll < ratios.rare + ratios.common) return 'common';
    return 'none';
}

/**
 * A bag of authored encounters for one rarity. Drawing removes the entry;
 * rare bags can empty until their refresh resets them.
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

/**
 * Per-rarity bags with a daily refresh. A rare entry is unique for the
 * day: once drawn it stays out until the next day.
 */
export class TravelEncounterPicker<T> {
    private readonly common: EncounterBag<T>;
    private readonly rare: EncounterBag<T>;
    private lastDay: number | null = null;

    constructor(common: T[], rare: T[], private readonly random: () => number = Math.random) {
        this.common = new EncounterBag(common, random);
        this.rare = new EncounterBag(rare, random);
    }

    pick(day: number): TravelPick<T> {
        if (this.lastDay !== day) {
            this.lastDay = day;
            this.common.reset();
            this.rare.reset();
        }
        const rarity = rollTravelEncounter(this.random);
        if (rarity === 'none') return { rarity };
        const entry = (rarity === 'rare' ? this.rare : this.common).draw();
        return { rarity: entry === undefined ? 'none' : rarity, entry };
    }
}
