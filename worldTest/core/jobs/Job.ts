
import type { TeamPosition } from '../../../src';
import type { JobsId } from '@core/types/jobs';
import type { GrowthProfile } from '../config/growth';
import { FlagId } from '../constants/storyFlags';
import type { SkillId } from '../skills';
import { JobStatKey } from '@core/constants/JobStatsLabels';
import { AnyEquipmentType, equipmentTypeMatches } from '@core/types/equipment';


export type JobPosition = TeamPosition;

/**
 * Equipment-driven row override on a Job ("if wearing at least `minCount`
 * item(s) matching `when`, place the unit in `position`"). Rules are checked
 * in declaration order; if none match, the job's default `position` applies.
 */
export type JobPositionRule = {
    when: AnyEquipmentType;
    position: JobPosition;
    minCount?: number;
    /** Short label used in UI row explanations (e.g. 'Bow', 'Staff', 'Knife'). */
    label?: string;
};


export type JobStatBonuses = Partial<Record<JobStatKey, number>>;

// One skill the job teaches: unlocked at a job level, levelled from 1 to
// its own maxLevel by the job's enhancement picks (maxLevel 1 = the skill
// cannot be enhanced; passives are always on and never castable).
export type JobSkillPlan = {
    skillId: SkillId;
    atJobLevel: number;
    maxLevel?: number;
    passive?: boolean;
};

// The job's progression ladder: what each job level teaches or grants.
export type JobProgression = {
    // The skills the job teaches, in learning order.
    skills: JobSkillPlan[];
    // The job levels that grant one enhancement PICK (the player
    // chooses which owned skill goes up one rank).
    enhancementAt: number[];
    // The level-7 title (the mastered star on the job list).
    masteryTitle: string;
};

// One character's progress in ONE job (each job keeps its own bucket:
// a character can hold all the jobs, each with its own xp and picks).
export type JobProgressState = {
    // Total job xp: 100 per level, 7 levels max.
    xp: number;
    // The level of each of the job's skills the character has raised (base id
    // -> 1..3; a missing id means level 1). Levels are per (character, job,
    // skill): the same skill can be level 3 in one job and level 1 in another.
    skillLevels: Record<string, number>;
    // Reached job level 7.
    mastered: boolean;
    // Enhancement picks waiting for the player's choice.
    pendingPicks: number;
};

// One requirement a character must meet to TAKE a job it has never held.
export type JobRequirement =
    // A specific held job must have reached this level.
    | { kind: 'jobLevel'; jobId: JobsId; level: number }
    // A specific held job must be mastered (Lv.7).
    | { kind: 'jobMastered'; jobId: JobsId }

// What a job needs to become available: the world flag a mission sets
// (unknown jobs stay hidden from the Oficio) and the character's own
// progress requirements.
export type JobUnlock = {
    // The global flag that reveals the job exists.
    knownBy?: FlagId;
    // What the character must have done to take the job.
    requirements?: JobRequirement[];
};


export class Job {
    constructor(
        readonly id: JobsId,
        readonly title: string,
        readonly allowedEquipment: AnyEquipmentType[],
        // Stat modifiers applied to the bearer while the job is held
        // (added on assignment, removed on swap). Plain numbers, not
        // statuses: they live directly on the character stats. These
        // ARE the job's level-1 identity — its base values layered on
        // top of the common DEFAULT_BASE (the soldier's +30 hp...).
        readonly statBonuses: JobStatBonuses = {},
        // The job's per-stat growth ratios (1 = the default gains;
        // missing stats use 1). The base values live in statBonuses.
        readonly growth?: GrowthProfile,
        // The job's progression ladder: the skills it teaches (each with
        // its learning level, cap and passive flag), the enhancement levels
        // and the mastery title. Undefined = no ladder (the Adventurer).
        readonly progression?: JobProgression,
        // What the player must know and the character must have done to
        // TAKE this job. Undefined = always available (no discovery).
        readonly unlock?: JobUnlock,
        // Default battle row of the job (front/center/back) when no weapon
        // or equipment rule below overrides it.
        readonly position: JobPosition = 'front',
        // Ordered equipment-driven row overrides ("if wearing X, move to Y").
        readonly positionRules: readonly JobPositionRule[] = [],
    ) { }

    /** Whether the job may wield a weapon of the given type. Untyped
     *  items (bags, outfits...) are always allowed. */
    allowsWeapon(weaponType: AnyEquipmentType | undefined): boolean {
        if (!weaponType) return true;
        return equipmentTypeMatches(this.allowedEquipment, weaponType);
    }
}
