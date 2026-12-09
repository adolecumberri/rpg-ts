import type { Character } from '@rpg';
import {
    DamageComposer,
    attackComponentsOf,
    defenceLayersOf,
    kindMultiplierFor,
    kindOfElement,
    kindTotalsOfBreakdown,
    mergeComponents,
    statusModifierSummary,
} from '@core';
import type { DamageComponent, DamageKindTotals, SkillSpec } from '@core';

export type ForecastDamageKind = keyof DamageKindTotals;

export type ForecastAttack = {
    hitRate: number;
    damage?: number;
    rawDamage?: number;
    kinds: ForecastDamageKind[];
    heal?: number;
    effects?: string[];
};

export type ForecastCombatant = {
    name: string;
    level: number;
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
};

export type ForecastTargetEntry = {
    targetId: string;
    targetName: string;
    hits: number;
    attack: ForecastAttack;
};

export function kindKeyOf(kinds: ForecastDamageKind[]): string {
    const list = Array.from(new Set(kinds)).sort();
    return list.length > 0 ? list.join('-') : 'physical';
}

export function combatantOf(character: Character): ForecastCombatant {
    return {
        name: character.name,
        level: character.experience.level,
        hp: Math.round(character.stats.hp),
        maxHp: Math.round(character.stats.totalHp),
        mana: Math.round(character.stats.mana ?? 0),
        maxMana: Math.round(character.stats.totalMana ?? 0),
    };
}

function hitRateOf(attacker: Character, defender: Character): number {
    const evasion = Math.min(100, defender.getStat('evasion'));
    const accuracy = attacker.getStat('accuracy');
    return Math.max(0, Math.min(100, Math.round(accuracy * (1 - evasion / 100))));
}

function skillStatusEffects(spec: SkillSpec): string[] {
    const statuses = [
        spec.statusOnSelf,
        spec.statusOnTargets,
        ...(spec.statusesOnTargets ?? []),
    ];
    const lines: string[] = [];
    for (const definition of statuses) {
        if (!definition) continue;
        const modifiers = statusModifierSummary(definition);
        if (modifiers.length === 0) continue;
        const text = definition.turns !== undefined ?
            `${modifiers.join(' · ')} · ${definition.turns} turns` :
            modifiers.join(' · ');
        lines.push(text);
    }
    return lines;
}

function forecastOf(
    components: DamageComponent[],
    attacker: Character,
    defender: Character,
    usesHitRoll = true,
): ForecastAttack {
    const result = DamageComposer.resolveKinds(
        components,
        defenceLayersOf(defender),
        kindMultiplierFor(defender, attacker),
        { breakdown: true },
    );
    const totals = kindTotalsOfBreakdown(result.breakdown);

    const kinds: ForecastDamageKind[] = [];
    if ((totals.physical ?? 0) > 0) kinds.push('physical');
    if ((totals.magical ?? 0) > 0) kinds.push('magical');
    if ((totals.true ?? 0) > 0) kinds.push('true');

    const hitRate = usesHitRoll ? hitRateOf(attacker, defender) : 100;
    const damage = Math.max(1, Math.round(result.total));
    const raw = components.reduce((sum, component) => sum + component.amount, 0);
    const rawDamage = Math.abs(raw - damage) >= 1 ? Math.round(raw) : undefined;

    return {
        hitRate,
        damage,
        rawDamage,
        kinds: kinds.length > 0 ? kinds : ['physical'],
    };
}

/** Pure basic-attack forecast (no side effects or RNG rolls). */
export function previewAttack(attacker: Character, defender: Character): ForecastAttack {
    return forecastOf(
        mergeComponents(attackComponentsOf(attacker)),
        attacker,
        defender,
    );
}

/** Pure skill forecast; returns undefined when a skill has nothing to confirm. */
export function previewSkillAttack(
    spec: SkillSpec,
    attacker: Character,
    defender: Character,
): ForecastAttack | undefined {
    const raw = spec.damageFor ? spec.damageFor(attacker) : spec.damage;
    const heal = spec.healFor ? spec.healFor(attacker, defender) : spec.heal;
    const effects = skillStatusEffects(spec);

    if (raw && raw.length > 0) {
        const components = mergeComponents(raw.map((component) => ({
            ...component,
            kind: component.kind ?? kindOfElement(component.element),
        })));
        return { ...forecastOf(components, attacker, defender, Boolean(spec.onHit)), effects };
    }
    if (heal !== undefined && heal > 0) {
        return { hitRate: 100, kinds: [], heal: Math.round(heal * 100) / 100, effects };
    }
    if (effects.length > 0) {
        const selfTarget = defender.id === attacker.id;
        return { hitRate: selfTarget ? 100 : hitRateOf(attacker, defender), kinds: [], effects };
    }
    return undefined;
}

/**
 * Computes per-target forecast entries for a single or multi-target selection.
 * Repeated ids (multi-hit skills) collapse into one entry with `hits > 1`.
 */
export function previewTargets(
    attacker: Character,
    targets: readonly Character[],
    spec?: SkillSpec,
): ForecastTargetEntry[] {
    const counts = new Map<string, { target: Character; hits: number }>();
    for (const target of targets) {
        const existing = counts.get(target.id);
        if (existing) {
            existing.hits += 1;
        } else {
            counts.set(target.id, { target, hits: 1 });
        }
    }

    const entries: ForecastTargetEntry[] = [];
    for (const { target, hits } of counts.values()) {
        const attack = spec ?
            previewSkillAttack(spec, attacker, target) :
            previewAttack(attacker, target);
        if (!attack) continue;
        entries.push({
            targetId: target.id,
            targetName: target.name,
            hits,
            attack,
        });
    }
    return entries;
}
