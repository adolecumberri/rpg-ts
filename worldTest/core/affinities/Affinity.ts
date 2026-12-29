import type { AffinityId } from '@core/types/affinities';
import type { JobStatBonuses } from '../jobs/Job';
import type { SkillId } from '../skills';

export type AffinityStatBonuses = JobStatBonuses;

export type AffinitySkillPlan = {
    skillId: SkillId;
    atAffinityLevel: number;
    maxLevel?: number;
    passive?: boolean;
};

export type AffinityProgression = {
    /** Combat skill that spends a turn to awaken this affinity for the fight. */
    activationSkillId: SkillId;
    /** Status name present on the character while this affinity is active in combat. */
    awakenedStatusName: string;
    /** Skills unlocked by this affinity while awakened in combat. */
    skills: AffinitySkillPlan[];
    /** Affinity levels that grant a skill upgrade point. */
    enhancementAt: number[];
};

export type AffinityProgressState = {
    xp: number;
    skillLevels: Partial<Record<SkillId, number>>;
    mastered: boolean;
    pendingPicks: number;
};

/**
 * Fixed per-character Affinity (a Gate / natural power parallel to Jobs):
 * provides mastery-scaled stat bonuses and a skill ladder that requires
 * spending a turn in combat to awaken via `progression.activationSkillId`.
 */
export class Affinity {
    constructor(
        readonly id: AffinityId,
        readonly title: string,
        // Stat bonuses scaled by mastery tier (40% / 60% / 80% / 100% across Lv.1..10),
        // applied straight to character stats just like a Job's statBonuses.
        readonly statBonuses: AffinityStatBonuses = {},
        // Combat activation skill, unlocked skill ladder, and upgrade milestones.
        readonly progression?: AffinityProgression,
    ) { }
}
