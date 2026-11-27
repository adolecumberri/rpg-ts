import { JOBS_ID } from '@core/types/jobs';
import { FLAGS } from '../storyFlags';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';

export const MAGE_JOB = new Job(
    JOBS_ID.MAGE_JOB,
    'Mage',
    [EQUIPMENT_TYPES.weapon.staff, EQUIPMENT_TYPES.armor.robe, EQUIPMENT_TYPES.hat.wizard_hat, EQUIPMENT_TYPES.armor.leader_armor],
    { hp: 18, totalHp: 18, defence: 4, magic: 30, magicDefence: 20, taunt: 1 },
    { hp: 1, totalHp: 1, attack: 0.7, defence: 0.7, magicDefence: 1.6, magic: 2, speed: 1 },
    {
        skills: [
            { skillId: 'perno_magico', atJobLevel: 1 },
            { skillId: 'healing_whispers', atJobLevel: 1 },
            { skillId: 'astra', atJobLevel: 3 },
            { skillId: 'double_strike', atJobLevel: 5 },
        ],
        enhancementAt: [2, 4, 6, 7],
        masteryTitle: 'Master Mage',
    },
    {
        knownBy: FLAGS["job:unlocked:mage"],
    },
);
