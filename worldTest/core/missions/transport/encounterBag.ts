export type TravelEncounterRarity = 'rare' | 'common' | 'none';

/**
 * The outside-mission travel roll. A normal travel can produce nothing
 * (75%), a common encounter (20%) or a rare encounter (5%).
 */
export function rollTravelEncounter(random: () => number): TravelEncounterRarity {
    const roll = random();
    if (roll < 0.05) return 'rare';
    if (roll < 0.25) return 'common';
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
