import type { ComponentLine } from './composer';
import { kindOfElement } from '../constants/damage';

export type DamageKindTotals = {
    physical: number;
    magical: number;
    true: number;
};

/** Sums a resolved breakdown's final damage per kind. */
export function kindTotalsOfBreakdown(lines: ComponentLine[]): Partial<DamageKindTotals> {
    const totals: Partial<DamageKindTotals> = {};
    for (const line of lines) {
        const kind = kindOfElement(line.element);
        totals[kind] = (totals[kind] ?? 0) + line.final;
    }
    return totals;
}
