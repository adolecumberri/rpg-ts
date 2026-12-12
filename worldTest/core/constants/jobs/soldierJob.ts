import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';
import { FLAGS } from '../storyFlags';

// The Order soldier (50 weight pts): massive HP & physical DEF, low ATK, slow, low evasion in plate, very weak M.DEF.
// Weights: defence 26 (+13), hp 23 (+92), attack 2 (+2), speed 2 (+1), evasion -3 (-6%).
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
        { hp: 23, defence: 26, attack: 2, speed: 2, evasion: -3 },
        { taunt: 2 },
    ),
    { hp: 2.0, totalHp: 2.0, defence: 2.3, attack: 0.6, speed: 0.8, magicDefence: 0.1, magic: 0.5, critChance: 0.7 },
    {
        skills: [
            { skillId: 'disarm', atJobLevel: 1 },
            { skillId: 'stand', atJobLevel: 1 },
            { skillId: 'shield_bash', atJobLevel: 3 },
            { skillId: 'derribo', atJobLevel: 5 },
        ],
        enhancementAt: [2, 5, 8, 10],
        masteryTitle: 'Master Soldier',
    },
    { knownBy: FLAGS['job:unlocked:soldier'] },
    'front',
);
