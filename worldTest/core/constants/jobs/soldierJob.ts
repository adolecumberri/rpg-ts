import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';
import { FLAGS } from '../storyFlags';

// The Order soldier (50 weight pts): massive HP & physical DEF, slow, low evasion in plate, very weak M.DEF.
// Weights: hp 21 (+84), defence 23 (+11.5), attack 7 (+7), speed 2 (+1), evasion -3 (-6%).
// Growth ratio budget = 7.0 across the 7 growing stats.
export const SOLDIER_JOB = new Job(
    JOBS_ID.SOLDIER_JOB,
    'Soldier',
    [
        EQUIPMENT_TYPES.armor.chestplate,
        EQUIPMENT_TYPES.hat.helmet,
        EQUIPMENT_TYPES.hat.head_band,
        EQUIPMENT_TYPES.weapon.sword,
        EQUIPMENT_TYPES.shield.shield,
        EQUIPMENT_TYPES.accessory.any,
    ],
    jobBonusesFromWeights(
        { hp: 21, defence: 23, attack: 7, speed: 2, evasion: -3 },
        { taunt: 2 },
    ),
    { hp: 1.9, totalHp: 1.9, defence: 2.0, attack: 0.9, speed: 0.8, magicDefence: 0.2, magic: 0.5, critChance: 0.7 },
    {
        skills: [
            { skillId: 'disarm', atJobLevel: 1 },
            { skillId: 'stand', atJobLevel: 1 },
            { skillId: 'shield_bash', atJobLevel: 3 },
            { skillId: 'derribo', atJobLevel: 5 },
        ],
        enhancementAt: [2, 4, 6, 7],
        masteryTitle: 'Master Soldier',
    },
    { knownBy: FLAGS['job:unlocked:soldier'] },
    'front',
);
