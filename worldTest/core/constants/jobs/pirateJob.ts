import { JOBS_ID } from '@core/types/jobs';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';
import { FLAGS } from '../storyFlags';


export const PIRATE_JOB = new Job(
    JOBS_ID.PIRATE_JOB,
    'Pirate',
    [EQUIPMENT_TYPES.weapon.knife, EQUIPMENT_TYPES.hat.head_band, EQUIPMENT_TYPES.armor.tunic, EQUIPMENT_TYPES.weapon.sword, EQUIPMENT_TYPES.armor.leader_armor],
    { hp: 22, totalHp: 22, attack: 8, defence: 5, speed: 5 },
    { attack: 1.2, defence: 0.9, speed: 1.3, hp: 1.2, totalHp: 1.2 },
    {
        skills: [
            { skillId: 'knife_mastery', atJobLevel: 1, maxLevel: 1 },
            { skillId: 'disarm_weapon', atJobLevel: 1, maxLevel: 1 },
            { skillId: 'escorbuto', atJobLevel: 3, maxLevel: 1 },
            { skillId: 'crew', atJobLevel: 5, maxLevel: 1 },
        ],
        enhancementAt: [2, 4, 6, 7],
        masteryTitle: 'Master Pirate',
    },
    {
        knownBy: FLAGS["job:unlocked:pirate"],
    },
    'front',
);
