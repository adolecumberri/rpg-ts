import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { FLAGS } from '../storyFlags';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';

// The Order mage (50 weight pts): massive MAG & high M.DEF, +1 mana regen (5/turn), slow & super fragile glass cannon.
// Weights: magic 24 (+36), magicDefence 19 (+9.5), speed 5 (+2.5), hp 2 (+8), manaRegen 2 (+1/turn), defence 1 (+0.5), evasion -3 (-6%).
// Growth ratio budget = 7.0 across the 7 growing stats.
export const MAGE_JOB = new Job(
    JOBS_ID.MAGE_JOB,
    'Mage',
    [
        EQUIPMENT_TYPES.weapon.staff,
        EQUIPMENT_TYPES.armor.robe,
        EQUIPMENT_TYPES.hat.wizard_hat,
        EQUIPMENT_TYPES.armor.leader_armor,
        EQUIPMENT_TYPES.accessory.any,
    ],
    jobBonusesFromWeights(
        { magic: 24, magicDefence: 19, speed: 5, hp: 2, manaRegen: 2, defence: 1, evasion: -3 },
        { taunt: 1 },
    ),
    { magic: 1.8, magicDefence: 1.7, speed: 1.0, critChance: 0.9, hp: 0.6, totalHp: 0.6, defence: 0.5, attack: 0.5 },
    {
        skills: [
            { skillId: 'perno_magico', atJobLevel: 1 },
            { skillId: 'healing_whispers', atJobLevel: 1 },
            { skillId: 'astra', atJobLevel: 3 },
            { skillId: 'double_strike', atJobLevel: 5 },
        ],
        enhancementAt: [2, 5, 8, 10],
        masteryTitle: 'Master Mage',
    },
    {
        knownBy: FLAGS['job:unlocked:mage'],
    },
    'center',
);
