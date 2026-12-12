import { JOBS_ID } from '@core/types/jobs';
import { Job } from '../../jobs/Job';
import { OBJECTS_SKILL_ID } from '../../skills';
import { EQUIPMENT_TYPES } from '../../types/equipment';

// Adventurer carries no flat job statBonuses, so leveling up as an
// Adventurer grants a mild +15% growth boost across all growing stats,
// and teaches the universal Objects skill set for consumables.
export const ADVENTURER_GROWTH_MULTIPLIER = 1.15;

export const ADVENTURER_JOB = new Job(
    JOBS_ID.ADVENTURER_JOB,
    'Adventurer',
    [EQUIPMENT_TYPES.weapon.any, EQUIPMENT_TYPES.accessory.any],
    {},
    {
        hp: ADVENTURER_GROWTH_MULTIPLIER,
        totalHp: ADVENTURER_GROWTH_MULTIPLIER,
        attack: ADVENTURER_GROWTH_MULTIPLIER,
        defence: ADVENTURER_GROWTH_MULTIPLIER,
        magicDefence: ADVENTURER_GROWTH_MULTIPLIER,
        magic: ADVENTURER_GROWTH_MULTIPLIER,
        speed: ADVENTURER_GROWTH_MULTIPLIER,
        critChance: ADVENTURER_GROWTH_MULTIPLIER,
    },
    {
        skills: [{ skillId: OBJECTS_SKILL_ID, atJobLevel: 1, maxLevel: 1 }],
        enhancementAt: [],
        masteryTitle: 'Seasoned Adventurer',
    },
    undefined,
    'front',
    [
        { when: EQUIPMENT_TYPES.weapon.bow, position: 'back', label: 'Bow' },
        { when: EQUIPMENT_TYPES.weapon.staff, position: 'center', label: 'Staff' },
    ],
);
