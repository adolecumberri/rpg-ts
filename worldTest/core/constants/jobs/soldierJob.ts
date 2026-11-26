import { JOBS_ID } from '@core/types/jobs';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';
import { FLAGS } from '../storyFlags';

// The Order soldier: leads the charge with the sword. The job's level-1
// identity (over the common base): +30 hp, +9 attack, +10 defence,
// +4 magic defence, +2 speed. Trained with the shield.
export const SOLDIER_JOB = new Job(
    JOBS_ID.SOLDIER_JOB,
    'Soldier',
    [EQUIPMENT_TYPES.armor.chestplate, EQUIPMENT_TYPES.hat.helmet, EQUIPMENT_TYPES.hat.head_band, EQUIPMENT_TYPES.weapon.sword, EQUIPMENT_TYPES.shield.shield],
    { hp: 30, totalHp: 30, attack: 9, defence: 10, magicDefence: 4, speed: 2, taunt: 2 },
    { hp: 1.6, totalHp: 1.6, attack: 1.3, defence: 1.3, magicDefence: 0.9, magic: 0.7, speed: 1.2 },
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
    { knownBy: FLAGS["job:unlocked:soldier"] },
    "front",
);
