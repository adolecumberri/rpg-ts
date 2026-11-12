import type { AnyStat, Character } from '../../../src';
import { DEFAULT_STATS } from '../../../src';

// ---------------------------------------------------------------------------
// The condition system of the auto battle: skills carry conditions that
// decide when their auto use is eligible. One descriptor type + one pure
// evaluator covers the whole matrix (self/ally/enemy × any/all/lowest/
// highest × over/below × fixed/percent); content only writes data.
// ---------------------------------------------------------------------------

export type ConditionSubject = 'self' | 'ally' | 'enemy';

// Which members of the examined side must satisfy the comparison.
// Ignored for subject 'self'. Status conditions only support 'any'
// and 'all'.
export type ConditionMatch = 'any' | 'all' | 'lowest' | 'highest';

// A status the examined members may carry: by polarity (positive =
// buff, negative = debuff/ailment) and/or by exact name. Both set =
// both must match.
export type StatusPredicate = {
    polarity?: 'positive' | 'negative';
    name?: string;
};

export type AutoStatCondition = {
    // Identifier for logs and the dev page (required in the registry).
    id?: string;
    subject: ConditionSubject;
    match?: ConditionMatch;
    stat: Exclude<AnyStat, 'rangeOf'>;
    compare: 'over' | 'below';
    value: number;
    // fixed: compare the raw stat value. percent: compare against the
    // stat's total (hp -> totalHp, mana -> totalMana...).
    valueType?: 'fixed' | 'percent';
    negate?: boolean;
    hasStatus?: never;
};

export type AutoStatusCondition = {
    id?: string;
    subject: ConditionSubject;
    match?: 'any' | 'all';
    hasStatus: StatusPredicate;
    negate?: boolean;
    stat?: never;
    compare?: never;
    value?: never;
    valueType?: never;
};

/**
 * A battle condition: exactly one of the stat comparison or the status
 * predicate. The stat half supports any/all/lowest/highest; the status
 * half only any/all.
 */
export type AutoCondition = AutoStatCondition | AutoStatusCondition;

export function isStatusCondition(condition: AutoCondition): condition is AutoStatusCondition {
    return condition.hasStatus !== undefined;
}

// A condition inside a skill policy: an inline descriptor or a named
// reference into the AUTO_CONDITIONS registry.
export type ConditionInput = AutoCondition | { ref: string };

export type ConditionContext = {
    // The fighter whose action is being planned.
    actor: Character;
    // Alive fighters of the actor's side (the actor included).
    allies: Character[];
    // Alive fighters of the opposing side.
    enemies: Character[];
};

// Percent conditions compare against the total of the stat. Unknown
// stats have no known total: validateCondition rejects them so content
// errors surface at definition time instead of mid-battle.
const TOTAL_STATS: Record<string, string> = {
    hp: 'totalHp',
    mana: 'totalMana',
};

export function totalStatNameOf(stat: string): string | undefined {
    return TOTAL_STATS[stat];
}

/** Returns an error description, or null when the condition is valid. */
export function validateCondition(condition: AutoCondition): string | null {
    if (['self', 'ally', 'enemy'].indexOf(condition.subject) === -1) {
        return `Unknown condition subject: ${condition.subject}.`;
    }
    if (isStatusCondition(condition)) {
        if ((condition as unknown as { stat?: unknown }).stat !== undefined) {
            return 'A condition needs exactly one of `stat` or `hasStatus`.';
        }
        const predicate = condition.hasStatus;
        if (predicate.polarity !== undefined &&
            ['positive', 'negative'].indexOf(predicate.polarity) === -1) {
            return `Unknown status polarity: ${predicate.polarity}.`;
        }
        if (condition.match !== undefined && condition.match !== 'any' && condition.match !== 'all') {
            return 'Status conditions only support \'any\' and \'all\'.';
        }
        return null;
    }

    const stat = condition.stat as AutoStatCondition['stat'] | undefined;
    const compare = condition.compare as AutoStatCondition['compare'] | undefined;
    const value = condition.value as number | undefined;
    if (stat === undefined) {
        return 'A condition needs exactly one of `stat` or `hasStatus`.';
    }
    if (compare !== 'over' && compare !== 'below') {
        return `Unknown compare: ${String(compare)}.`;
    }
    const valueType = condition.valueType as AutoStatCondition['valueType'] | undefined;
    if (valueType !== 'fixed' && valueType !== 'percent') {
        return `Unknown valueType: ${String(valueType)}.`;
    }
    if (value === undefined || !Number.isFinite(value)) {
        return 'Condition value must be a number.';
    }
    if (stat === undefined || !(stat in DEFAULT_STATS)) {
        return `Unknown stat '${String(stat)}' in condition.`;
    }
    if (valueType === 'percent' && !totalStatNameOf(stat)) {
        return `Percent condition on '${stat}' has no known total stat.`;
    }
    return null;
}

/**
 * Whether the condition holds for the current battle state. Throws on
 * malformed conditions (they must be rejected at definition time).
 */
export function evaluateCondition(condition: AutoCondition, context: ConditionContext): boolean {
    const error = validateCondition(condition);
    if (error) throw new Error(error);

    const members = condition.subject === 'self' ?
        [context.actor] :
        condition.subject === 'ally' ? context.allies : context.enemies;
    const alive = members.filter((character) => character.stats.hp > 0);
    if (alive.length === 0) return false;

    if (isStatusCondition(condition)) {
        const predicate = condition.hasStatus;
        const carries = (character: Character): boolean => {
            for (const status of character.statusManager.statuses.values()) {
                if (predicate.polarity !== undefined &&
                    status.definition.polarity !== predicate.polarity) continue;
                if (predicate.name !== undefined && status.definition.name !== predicate.name) continue;
                return true;
            }
            return false;
        };
        const matched = condition.match === 'all' ? alive.every(carries) : alive.some(carries);
        return condition.negate ? !matched : matched;
    }

    const statCondition = condition as AutoStatCondition;
    const values = alive.map((character) => conditionValue(character, statCondition));
    const passes = (value: number) =>
        statCondition.compare === 'over' ? value > statCondition.value : value < statCondition.value;

    switch (statCondition.match ?? 'any') {
    case 'all':
        return values.every(passes);
    case 'lowest':
        return passes(Math.min(...values));
    case 'highest':
        return passes(Math.max(...values));
    default:
        return values.some(passes);
    }
}

function conditionValue(character: Character, condition: AutoStatCondition): number {
    if (condition.valueType !== 'percent') {
        const value = character.getStat(condition.stat);
        return Number.isFinite(value) ? value : 0;
    }
    const totalStat = totalStatNameOf(condition.stat);
    if (!totalStat) return 0; // rejected by validateCondition
    const total = character.getStat(totalStat as keyof typeof DEFAULT_STATS);
    const current = character.getStat(condition.stat);
    return total > 0 ? (current / total) * 100 : 0;
}

/** Human text for the dev page and battle logs, e.g. 'lowest ally hp below 25%'. */
export function describeCondition(condition: AutoCondition): string {
    const subject = condition.subject;
    const match = condition.subject === 'self' ? '' : `${condition.match ?? 'any'} `;
    if (isStatusCondition(condition)) {
        const predicate = condition.hasStatus;
        const label = predicate.name ?
            `'${predicate.name}'` :
            `${predicate.polarity ?? ''} status${predicate.polarity ? 'es' : ''}`.trim();
        return `${match}${subject} ${condition.negate ? 'without' : 'with'} ${label}`;
    }
    return `${match}${subject} ${condition.stat} ${condition.compare} ${condition.value}${condition.valueType === 'percent' ? '%' : ''}`;
}
