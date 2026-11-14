export type Reprisal = {
    reprisalId: string;
    battleId?: string;
    instanceId: string;
    placeId: string;
    createdDay: number;
    consumed: boolean;
};

/**
 * Pending one-shot reprisals created by fleeing a mission. The registry is
 * pure state; the entry command reads it and the battle layer consumes it.
 */
export class ReprisalRegistry {
    private entries = new Map<string, Reprisal>();

    create(entry: Omit<Reprisal, 'reprisalId' | 'consumed'>): Reprisal {
        const reprisal: Reprisal = {
            ...entry,
            reprisalId: `${entry.instanceId}:reprisal`,
            consumed: false,
        };
        this.entries.set(reprisal.reprisalId, reprisal);
        return reprisal;
    }

    at(placeId: string): Reprisal | undefined {
        for (const entry of this.entries.values()) {
            if (!entry.consumed && entry.placeId === placeId) return entry;
        }
        return undefined;
    }

    consume(reprisalId: string): boolean {
        const entry = this.entries.get(reprisalId);
        if (!entry || entry.consumed) return false;
        entry.consumed = true;
        return true;
    }

    all(): Reprisal[] {
        return Array.from(this.entries.values());
    }

    pending(): Reprisal[] {
        return this.all().filter((entry) => !entry.consumed);
    }

    snapshot(): Reprisal[] {
        return this.all().map((entry) => ({ ...entry }));
    }

    restore(saved: Reprisal[]): void {
        for (const entry of saved) this.entries.set(entry.reprisalId, { ...entry });
    }
}
