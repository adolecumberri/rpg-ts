import type { Item } from '@rpg';
import type { IconId } from '../../ui/icons/Icon';
import { STAT_CATALOG } from '../../constants/stats';
import type { StatKey } from '../../constants/stats';

export type StatRowView = {
    key: string;
    icon: IconId;
    label: string;
    value: string;
    colorVar: string;
};

const KNOWN_KEYS: readonly StatKey[] = STAT_CATALOG.map((entry) => entry.key);

/** Computes stat bonus rows from a set of items across the full STAT_CATALOG. */
export function statsOfItems(items: readonly Item[]): StatRowView[] {
    const totals = new Map<StatKey, number>();
    for (const item of items) {
        for (const effect of item.definition.effects ?? []) {
            if (effect.typeOfModification !== 'BUFF_FIXED') continue;
            const key = effect.stat as StatKey;
            if (!KNOWN_KEYS.includes(key)) continue;
            totals.set(key, (totals.get(key) ?? 0) + effect.value);
        }
    }
    return STAT_CATALOG.map((entry) => {
        const value = totals.get(entry.key) ?? 0;
        return {
            key: entry.key,
            icon: entry.icon,
            label: entry.label,
            value: value === 0 ? '' : `${value > 0 ? '+' : ''}${value}${entry.suffix ?? ''}`,
            colorVar: entry.colorVar,
        };
    });
}
