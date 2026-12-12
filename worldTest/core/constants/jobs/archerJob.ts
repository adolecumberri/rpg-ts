import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { FLAGS } from '../storyFlags';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';

// The Order archer (50 weight pts): fastest (~1.5x soldier), accurate & evasive anti-mage crit sniper, low phys DEF.
// Weights: critChance 13 (+6.5%), magicDefence 11 (+5.5), speed 10 (+5), accuracy 5 (+10%), attack 5 (+5), evasion 3 (+6%), hp 3 (+12).
// Growth ratio budget = 7.0 across the 7 growing stats.
export const ARCHER_JOB = new Job(
    JOBS_ID.ARCHER_JOB,
    'Archer',
    [
        EQUIPMENT_TYPES.weapon.bow,
        EQUIPMENT_TYPES.weapon.knife,
        EQUIPMENT_TYPES.hat.head_band,
        EQUIPMENT_TYPES.armor.leader_armor,
        EQUIPMENT_TYPES.accessory.any,
    ],
    jobBonusesFromWeights(
        { critChance: 13, magicDefence: 11, speed: 10, accuracy: 5, attack: 5, evasion: 3, hp: 3 },
        { taunt: 1 },
    ),
    { speed: 1.3, attack: 0.8, critChance: 2.1, magicDefence: 1.3, hp: 0.8, totalHp: 0.8, defence: 0.5, magic: 0.2 },
    {
        skills: [
            { skillId: 'foot_shot', atJobLevel: 1 },
            { skillId: 'piercing_shot', atJobLevel: 1 },
            { skillId: 'concentration', atJobLevel: 1 },
            { skillId: 'nature_salve', atJobLevel: 3 },
            { skillId: 'focus_the_eyes', atJobLevel: 5 },
        ],
        enhancementAt: [2, 5, 8, 10],
        masteryTitle: 'Master Archer',
    },
    {
        knownBy: FLAGS['job:unlocked:archer'],
    },
    'back',
    [
        { when: EQUIPMENT_TYPES.weapon.knife, position: 'center', label: 'Knife' },
    ],
);
