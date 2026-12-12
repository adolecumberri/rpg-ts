import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';
import { FLAGS } from '../storyFlags';

// Pirate skirmisher (50 weight pts): fast, nimble melee attacker between Soldier and Archer.
// Weights: attack 13 (+13), speed 10 (+5), hp 9 (+36), defence 7 (+3.5), accuracy 3 (+6%), evasion 3 (+6%), critChance 3 (+1.5%), magicDefence 2 (+1).
// Growth ratio budget = 7.0 across the 7 growing stats.
export const PIRATE_JOB = new Job(
    JOBS_ID.PIRATE_JOB,
    'Pirate',
    [
        EQUIPMENT_TYPES.weapon.knife,
        EQUIPMENT_TYPES.hat.head_band,
        EQUIPMENT_TYPES.armor.tunic,
        EQUIPMENT_TYPES.weapon.sword,
        EQUIPMENT_TYPES.armor.leader_armor,
        EQUIPMENT_TYPES.accessory.any,
    ],
    jobBonusesFromWeights(
        { attack: 13, speed: 10, hp: 9, defence: 7, accuracy: 3, evasion: 3, critChance: 3, magicDefence: 2 },
        { taunt: 1 },
    ),
    { attack: 1.4, speed: 1.4, critChance: 1.2, hp: 1.1, totalHp: 1.1, defence: 0.8, magicDefence: 0.6, magic: 0.5 },
    {
        skills: [
            { skillId: 'knife_mastery', atJobLevel: 1, maxLevel: 1 },
            { skillId: 'disarm_weapon', atJobLevel: 1, maxLevel: 1 },
            { skillId: 'escorbuto', atJobLevel: 3, maxLevel: 1 },
            { skillId: 'crew', atJobLevel: 5, maxLevel: 1 },
        ],
        enhancementAt: [2, 5, 8, 10],
        masteryTitle: 'Master Pirate',
    },
    {
        knownBy: FLAGS['job:unlocked:pirate'],
    },
    'front',
);
