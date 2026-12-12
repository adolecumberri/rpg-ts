import type { Character } from '@rpg';
import {
    OBJECTS_SKILL_ID,
    jobProgressOf,
    skillCostLabel,
    skillEffectSummary,
    specOf,
} from '@core';
import type { Job, WorldSession } from '@core';

export type JobSkillLadderRow = {
    baseId: string;
    name: string;
    known: boolean;
    level: number;
    atJobLevel: number;
    description: string;
    costLabel?: string;
    effectSummary?: string;
    passive: boolean;
};

/** Loads and formats the progression skill rows for one (character, job) pair. */
export function jobSkillRowsFor(
    session: WorldSession,
    character: Character,
    job: Job,
): JobSkillLadderRow[] {
    const progress = jobProgressOf(character, job.id);
    return (job.progression?.skills ?? []).map((plan) => {
        const known = plan.skillId === OBJECTS_SKILL_ID || session.knowsSkill(plan.skillId);
        const level = progress.skillLevels[plan.skillId] ?? 1;
        const spec = specOf(plan.skillId, level);
        const costLabel = known && spec ? skillCostLabel(spec) : undefined;
        const rawSummary = known && spec ? skillEffectSummary(spec) : undefined;
        const effectSummary = rawSummary && rawSummary !== spec?.description ? rawSummary : undefined;
        return {
            baseId: plan.skillId,
            name: known ? (spec?.name ?? plan.skillId) : '????',
            known,
            level,
            atJobLevel: plan.atJobLevel,
            description: known ?
                (spec?.description || 'No description available.') :
                `Unlocks at Job Lv.${plan.atJobLevel}.`,
            costLabel: costLabel || undefined,
            effectSummary: effectSummary || undefined,
            passive: Boolean(plan.passive || spec?.passive),
        };
    });
}
