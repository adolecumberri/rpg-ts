import { DEFAULT_STAT_MODIFIERS, MODIFICATION_TYPES, ModificationTypes } from '../constants/stats.constants';
import type { AnyStat } from './Stats';

export type ModifiersRecord = Partial<Record<AnyStat, Record<ModificationTypes, number>>>;

type StatsModificationConstructor = { modifiers: ModifiersRecord };

/** Manages the stat modifications of one source (status, equipment...). */
export class StatsModifier {
    modifiers: ModifiersRecord = {};

    constructor(params: StatsModificationConstructor = { modifiers: {} }) {
        this.modifiers = params.modifiers ?? {};
    }

    private bucketOf(key: AnyStat): Record<ModificationTypes, number> {
        const existing = this.modifiers[key];
        if (existing) return existing;
        const created = { ...DEFAULT_STAT_MODIFIERS };
        this.modifiers[key] = created;
        return created;
    }

    getStatModifier(key: AnyStat, type: ModificationTypes): number {
        return this.bucketOf(key)[type];
    }

    getAllStatModifiers(key: AnyStat): Record<ModificationTypes, number> {
        return this.bucketOf(key);
    }

    removeStatModifier(stat: AnyStat, type: ModificationTypes) {
        const bucket = this.modifiers[stat];
        if (bucket) {
            bucket[type] = DEFAULT_STAT_MODIFIERS[type];
        }
    }

    removeAllStatModifiers(stat: AnyStat) {
        if (this.modifiers[stat]) {
            this.modifiers[stat] = { ...DEFAULT_STAT_MODIFIERS };
        }
    }

    resetAllModifiers() {
        this.modifiers = {};
    }

    setModifier(stat: AnyStat, type: ModificationTypes, value: number) {
        this.bucketOf(stat)[type] = value;
    }

    setModifiers(modifiers: ModifiersRecord) {
        this.modifiers = modifiers;
    }

    isPercentageModification(type: ModificationTypes): boolean {
        return type === MODIFICATION_TYPES.BUFF_PERCENTAGE ||
            type === MODIFICATION_TYPES.DEBUFF_PERCENTAGE;
    }
}
