import { MODIFICATION_TYPES, ModificationTypes } from '../constants/stats.constants';
import { ACTION_HANDLER, STATUS_DURATIONS, STATUS_USAGE_FREQUENCY } from '../constants/status.constants';
import { uniqueId } from '../helpers/common.helpers';
import { EventMoment } from '../types/generalEvents.types';
import type { Character } from './Character';
import { AnyStat, Stats } from './Stats';

export type StatusInstanceConstructor = {
    definition: StatusDefinition;
    id?: string;
    timesUsed?: number;
    timesTriggered?: number;
}

export const DEFAULT_STATUS_OBJECT: StatusDefinition = {
    duration: { type: STATUS_DURATIONS.TEMPORAL, value: 1 },
    applyOn: 'before_attack',
    usageFrequency: STATUS_USAGE_FREQUENCY.ONCE,
    statsAffected: [],
    name: 'default_status',
};

export interface StatusDurationPermanent {
    type: typeof STATUS_DURATIONS.PERMANENT;
}

export interface StatusDurationTemporal {
    type: typeof STATUS_DURATIONS.TEMPORAL;
    value?: number;
}

export type StatusActivationFunction = (arg: {
    from: number,
    to: number,
    value: number,
    modificationType: ModificationTypes,
}) => ({
    finalValue: number,
    initialValue: number;
    variation: number;
});

export type StatusDuration = StatusDurationPermanent | StatusDurationTemporal;


export type StatusUsageFrequency = keyof typeof STATUS_USAGE_FREQUENCY;

export interface AffectedStatDescriptor {
    typeOfModification: ModificationTypes;
    from: AnyStat,
    to: AnyStat,
    value: number;
    id?: number | string;
    timesUsed?: number;
}


export interface StatusDefinition {
    name: string;
    // Human explanation shown in tooltips (what the status actually does).
    description?: string;
    applyOn: EventMoment;
    duration: StatusDuration;
    usageFrequency: StatusUsageFrequency;
    statsAffected: AffectedStatDescriptor[];
    triggersOnAdd?: boolean;
    onAdd?: (character: Character) => void;
    onRemove?: (character: Character) => void;
    onTrigger?: (character: Character) => void;
    // Fires once per impact hit the bearer applies. The damage pipeline
    // passes the hit's payload (typed `unknown` so the library stays
    // agnostic of the game's hit context), letting the status add
    // damage to the hit or raise its impact count (Sheen, Phantom).
    onImpactHit?: (character: Character, payload?: unknown) => void;
    // One-shot charges: the manager removes the status after its
    // on-impact-hit hook fires (Sheen Ready, Phantom Strike).
    consumedOnImpactHit?: boolean;
    // Additive extension: a signed variation applied to the FINAL
    // damage of every hit the bearer receives (after defence, affinities
    // and reactions). -70 = takes 70% less damage; positive values make
    // the bearer take more (vulnerability). True damage skips it.
    finalDamageVariation?: {
        percent: number;
    };
}


export class StatusInstance {
    id: string = uniqueId();
    definition: StatusDefinition;
    timesTriggered: number = 0;
    timesUsed: number = 0;

    constructor(config: StatusInstanceConstructor) {
        // Each instance keeps its own definition copy so duration ticks
        // do not leak between instances.
        this.definition = { ...config.definition };
        this.id = config.id ?? uniqueId();
        this.timesTriggered = config.timesTriggered ?? 0;
        this.timesUsed = config.timesUsed ?? 0;

        if (this.definition.duration.type === STATUS_DURATIONS.TEMPORAL) {
            this.definition.duration = { ...this.definition.duration };
        }
    }

    // Each status owns its modifier source so it can be removed cleanly.
    getModifierSourceId(): string {
        return `status:${this.id}`;
    }

    triggerInstances(stats: Stats): void {
        this.timesTriggered++;

        if (!this.canActivate() && this.definition.duration.type === STATUS_DURATIONS.TEMPORAL) {
            const temporalValue = (this.definition.duration as StatusDurationTemporal).value ?? 0;
            (this.definition.duration as StatusDurationTemporal).value = temporalValue - 1;
            return;
        }

        for (const statAffectedDescriptor of this.definition.statsAffected) {
            if (stats[statAffectedDescriptor.from as keyof Stats] === undefined ||
                stats[statAffectedDescriptor.to as keyof Stats] === undefined) {
                console.warn(
                    `Stat "${statAffectedDescriptor.from}" or "${statAffectedDescriptor.to}" ` +
                    'not found in stats object. Skipping status effect application.',
                );
                continue;
            }

            const result = ACTION_HANDLER({
                from: stats[statAffectedDescriptor.from as keyof Stats] as number,
                to: stats[statAffectedDescriptor.to as keyof Stats] as number,
                value: statAffectedDescriptor.value,
                modificationType: statAffectedDescriptor.typeOfModification,
            });

            // Percentages keep their raw value: the stat calculation
            // already scales by /100, so storing the pre-converted
            // variation here would apply the percentage twice.
            const isPercentage =
                statAffectedDescriptor.typeOfModification === MODIFICATION_TYPES.BUFF_PERCENTAGE ||
                statAffectedDescriptor.typeOfModification === MODIFICATION_TYPES.DEBUFF_PERCENTAGE;
            stats.getModifierSource(this.getModifierSourceId()).setModifier(
                statAffectedDescriptor.to,
                statAffectedDescriptor.typeOfModification,
                isPercentage ? Math.abs(statAffectedDescriptor.value) : Math.abs(result.variation),
            );
        }

        // Temporal statuses lose one tick after each trigger.
        if (this.definition.duration.type === STATUS_DURATIONS.TEMPORAL) {
            this.definition.duration.value = (this.definition.duration.value ?? 0) - 1;
        }
        this.timesUsed++;
    }


    /** Whether the status can trigger under its duration/usage rules. */
    canActivate(): boolean {
        const { type } = this.definition.duration;

        if (type === STATUS_DURATIONS.TEMPORAL) {
            // A one-shot status triggers only once.
            if (this.definition.usageFrequency === 'ONCE' && this.hasBeenUsed()) {
                return false;
            }

            return ((this.definition.duration as StatusDurationTemporal).value ?? 0) > 0;
        } else if (type === STATUS_DURATIONS.PERMANENT) {
            if (this.definition.usageFrequency === 'PER_ACTION') return true;
            if (this.definition.usageFrequency === 'ONCE') return this.timesUsed === 0;
            return false;
        }

        return false;
    }

    hasBeenUsed(): boolean {
        return this.timesUsed > 0;
    }

    isExpired(): boolean {
        const { type } = this.definition.duration;

        if (type === STATUS_DURATIONS.PERMANENT) return false;

        if (type === STATUS_DURATIONS.TEMPORAL) {
            const value = this.definition.duration.value ?? 0;

            // Expired when the duration reaches zero, or when a one-shot
            // status has already been used.
            if (this.definition.usageFrequency === 'ONCE') {
                return this.hasBeenUsed() && value === 0;
            }

            return value === 0;
        }

        return true;
    }
}

