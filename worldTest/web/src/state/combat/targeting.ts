import type { SkillSpec } from '@core';

export type SelectionKind = 'single' | 'wide' | 'multiHit' | 'prefilled';

export type SelectionRules = {
    kind: SelectionKind;
    max: number;
};

export type PickableSide = 'enemy' | 'ally' | 'any' | 'none';

/** Which side the active command may select targets from. */
export function pickableSideOf(spec: SkillSpec | undefined): PickableSide {
    if (!spec) return 'enemy';
    if (spec.targeting === 'ENEMY') return 'enemy';
    if (spec.targeting === 'ALLY') return 'ally';
    if (spec.targeting === 'ANY') return 'any';
    return 'none';
}

/** Resolves target selection semantics for an attack or skill. */
export function selectionRulesOf(options: {
    targeting: string;
    count: number;
    poolSize: number;
    multiHit?: boolean;
}): SelectionRules {
    if (options.count === 0) return { kind: 'prefilled', max: options.poolSize };
    if (options.multiHit) return { kind: 'multiHit', max: options.count };
    if (options.count === 1) return { kind: 'single', max: 1 };
    return { kind: 'wide', max: options.count };
}

/** Pure toggle for target ids under the active selection rules. */
export function toggleTarget(selection: string[], id: string, rules: SelectionRules): string[] {
    if (rules.kind === 'prefilled') return selection;

    if (rules.kind === 'multiHit') {
        const hits = selection.filter((entry) => entry === id).length;
        if (hits >= rules.max) return selection.filter((entry) => entry !== id);
        if (selection.length >= rules.max) return selection;
        return [...selection, id];
    }

    if (selection.includes(id)) return selection.filter((entry) => entry !== id);
    if (selection.length >= rules.max) return selection;
    return [...selection, id];
}

export function isValidSelection(selection: string[], rules: SelectionRules): boolean {
    return selection.length === rules.max;
}
