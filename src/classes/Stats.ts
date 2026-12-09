import { DEFAULT_STATS } from '../constants/stats.constants';
import { lifeCheckHelper } from '../helpers/common.helpers';
import { StatsModifier } from './StatsModifier';
import { DEFAULT_STAT_MODIFIERS, ModificationTypes } from '../constants/stats.constants';

export interface Statistics {
    attack: number;
    defence: number;
    isAlive: number;
    totalHp: number;
    hp: number;
    // Weight of being randomly targeted in auto battles: a defender is
    // picked with probability taunt / (sum of the alive team's taunt).
    // Defaults to 1, so everyone at 1 behaves like a uniform random
    // pick. Optional for backward compatibility with Stats literals.
    taunt?: number;
    // Battle weariness: every basic attack adds fatigue; penalties kick
    // in at thresholds and 100 knocks the character out. Defaults to 0.
    fatigue?: number;
    // Percent chance (0-100) an attack lands. Below 100 the attack
    // rolls to hit; at 100 (default) every attack lands.
    accuracy?: number;
    // Life-manipulation stats. Optional for save/literal compatibility;
    // DEFAULT_STATS supplies the zeros.
    lifestealPercent?: number;
    absorptionPercent?: number;
    regenPercent?: number;
    healingReductionPercent?: number;
    barrierGainReductionPercent?: number;
    // Enhanced combat stats: seeded by DEFAULT_STATS so getStat never
    // resolves them to NaN, even outside the game layer.
    magicDefence?: number;
    critChance?: number;
    critMultiplier?: number;
    speed?: number;
    magic?: number;
    rangeOf?: 'short' | 'long' | 'all';
    evasion?: number;
    mana?: number;
    totalMana?: number;
    manaRegen?: number;
}

// A key of the Statistics record.
export type AnyStat = keyof Statistics

export class Stats<T extends Statistics = Statistics> implements Statistics {
    // Declare that these exist (populated by Object.assign in constructor)
    declare attack: number;
    declare defence: number;
    declare isAlive: number;
    declare totalHp: number;
    declare hp: number;
    declare taunt: number;
    declare fatigue: number;
    declare accuracy: number;
    declare lifestealPercent: number;
    declare absorptionPercent: number;
    declare regenPercent: number;
    declare healingReductionPercent: number;
    declare barrierGainReductionPercent: number;
    declare magicDefence: number;
    declare critChance: number;
    declare critMultiplier: number;
    declare speed: number;
    declare magic: number;
    declare rangeOf: 'short' | 'long' | 'all';
    declare evasion: number;
    declare mana: number;
    declare totalMana: number;
    declare manaRegen: number;
    private modifierSources: Map<string, StatsModifier> = new Map();

    get statsModifier(): StatsModifier {
        // Legacy alias for the shared status modifier source.
        return this.getModifierSource('status');
    }

    set statsModifier(value: StatsModifier) {
        this.modifierSources.set('status', value ?? new StatsModifier());
    }

    constructor(params: Partial<T> = {} as Partial<T>) {
        const {
            totalHp = DEFAULT_STATS.totalHp,
            hp = DEFAULT_STATS.hp,
        } = params;

        const processedProps = Object.assign({ ...DEFAULT_STATS },
            {
                ...params,
                ...lifeCheckHelper({
                    hp,
                    totalHp,
                    clamped: true,
                }),
            },
        );

        Object.assign(this, processedProps);
        this.modifierSources.set('status', new StatsModifier());
    }

    getModifierSource(sourceId: string): StatsModifier {
        if (!this.modifierSources.has(sourceId)) {
            this.modifierSources.set(sourceId, new StatsModifier());
        }

        return this.modifierSources.get(sourceId) as StatsModifier;
    }

    setModifierSource(sourceId: string, modifier: StatsModifier): void {
        this.modifierSources.set(sourceId, modifier);
    }

    removeModifierSource(sourceId: string): void {
        this.modifierSources.delete(sourceId);
    }

    clearModifierSources(): void {
        this.modifierSources.clear();
        this.modifierSources.set('status', new StatsModifier());
    }

    getCombinedStatModifiers(key: keyof Statistics): Record<ModificationTypes, number> {
        const result: Record<ModificationTypes, number> = { ...DEFAULT_STAT_MODIFIERS };

        for (const source of this.modifierSources.values()) {
            const modifiers = source.getAllStatModifiers(key);
            result.BUFF_FIXED += modifiers.BUFF_FIXED;
            result.BUFF_PERCENTAGE += modifiers.BUFF_PERCENTAGE;
            result.DEBUFF_FIXED += modifiers.DEBUFF_FIXED;
            result.DEBUFF_PERCENTAGE += modifiers.DEBUFF_PERCENTAGE;
        }

        return result;
    }

    calculateStatVariation(key: keyof Statistics): number {
        const allStatModifiers = this.getCombinedStatModifiers(key);

        // Indexed through a cast so consumers can widen `Statistics`
        // through interface merging without breaking this lookup.
        const originalValue = (this as unknown as Record<keyof Statistics, number>)[key];
        let modifiedValue = 0;

        modifiedValue += allStatModifiers.BUFF_FIXED - allStatModifiers.DEBUFF_FIXED;
        modifiedValue += originalValue * ((allStatModifiers.BUFF_PERCENTAGE - allStatModifiers.DEBUFF_PERCENTAGE) / 100);

        modifiedValue = Math.round(modifiedValue * 100) / 100;
        return modifiedValue;
    };

    calculateStatValue(key: keyof Statistics): number {
        const value = (this as unknown as Record<keyof Statistics, number>)[key] + this.calculateStatVariation(key);
        return Math.round(value * 100) / 100;
    }

    get(prop: keyof Statistics) {
        return this.calculateStatValue(prop);
    }
}
