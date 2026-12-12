import type { Character } from '../../../src';
import type { SkillSpec } from '../skills';
import { MANA } from '../config/mana';
import { loadoutOf } from '../equipment/loadout';
import { isShieldEquipmentType } from '../types/equipment';

// ---------------------------------------------------------------------------
// Skill gating: what a fighter must pay or wear to use a skill, shared
// by the UI (disabling buttons with reasons), the manual engine gate
// (resolveManualSkill keeps the engine honest) and the auto planner's
// affordability filter. Costs: mana (with per-battle manaGrowth starting
// after the 2nd use) and an hp share (a percent of the user's TOTAL hp,
// at least 1). Requirements: a shield in the shield slot.
// ---------------------------------------------------------------------------

/** Per-cast mana growth added after MANA.freeUsesBeforeGrowth casts (0 for free skills). */
export function manaGrowthOf(spec: SkillSpec): number {
    if ((spec.manaCost ?? 0) <= 0) return 0;
    return spec.manaGrowth ?? MANA.defaultManaGrowth;
}

/**
 * Live mana cost for a skill given how many times this fighter already cast it
 * in the current battle (`timesUsed`: 0 on 1st cast, 1 on 2nd cast, 2 on 3rd...).
 * Casts 1 and 2 stay at base `manaCost`; from cast 3 onward, each cast adds `manaGrowth`.
 */
export function effectiveManaCostOf(spec: SkillSpec, timesUsed = 0): number {
    const base = spec.manaCost ?? 0;
    if (base <= 0) return 0;
    const growthStacks = Math.max(0, timesUsed - (MANA.freeUsesBeforeGrowth - 1));
    return base + manaGrowthOf(spec) * growthStacks;
}

/** The hp a skill costs its user right now (0 = no hp cost). */
export function hpCostOf(spec: SkillSpec, character: Character): number {
    const percent = spec.hpCostPercent ?? 0;
    if (percent <= 0) return 0;
    return Math.max(1, Math.round((percent / 100) * character.stats.totalHp));
}

/** Whether the bearer wears a shield. */
export function wearsShield(character: Character): boolean {
    return (loadoutOf(character).items.hand ?? []).some(
        (item) => isShieldEquipmentType(item.definition.equipmentType),
    );
}

/** Whether the fighter can use the skill right now: escalated mana, hp share
 *  (the payment must leave at least 1 hp) and the shield requirement. */
export function canAffordSkill(spec: SkillSpec, character: Character, timesUsed = 0): boolean {
    if (effectiveManaCostOf(spec, timesUsed) > (character.stats.mana ?? 0)) return false;
    if (spec.hpCostPercent && character.stats.hp <= hpCostOf(spec, character)) return false;
    if (spec.requiresShield && !wearsShield(character)) return false;
    return true;
}

/** A short cost line for the UI ('16 MANA', '20 MANA (+4) · 25% HP', 'Free'). */
export function skillCostLabel(spec: SkillSpec, timesUsed = 0): string {
    const parts: string[] = [];
    const baseMana = spec.manaCost ?? 0;
    const mana = effectiveManaCostOf(spec, timesUsed);
    if (mana > 0) {
        const extra = mana - baseMana;
        parts.push(extra > 0 ? `${mana} MANA (+${extra})` : `${mana} MANA`);
    }
    if (spec.hpCostPercent) parts.push(`${spec.hpCostPercent}% HP`);
    if (spec.requiresShield) parts.push('shield');
    return parts.length > 0 ? parts.join(' · ') : 'Free';
}

/** Why the fighter cannot use the skill (undefined = usable). */
export function skillUnavailableReason(
    spec: SkillSpec,
    character: Character,
    timesUsed = 0,
): string | undefined {
    const mana = effectiveManaCostOf(spec, timesUsed);
    if (mana > (character.stats.mana ?? 0)) {
        return `Needs ${mana} MANA`;
    }
    if (spec.hpCostPercent && character.stats.hp <= hpCostOf(spec, character)) {
        return `Needs ${spec.hpCostPercent}% HP`;
    }
    if (spec.requiresShield && !wearsShield(character)) {
        return 'Needs a shield';
    }
    return undefined;
}
