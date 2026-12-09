import { JOBS_ID } from '@core/types/jobs';
import { jobBonusesFromWeights } from '../../config/growth';
import { FLAGS } from '../storyFlags';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';

// The Order mage (50 weight pts): strong MAG, high M.DEF & mana regen, low evasion, super fragile vs physical hits.
// Weights: magicDefence 18 (+9), magic 14 (+21), manaRegen 8 (+4/turn), speed 7 (+3.5), hp 4 (+16), defence 2 (+1), evasion -3 (-6%).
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
        { magic: 14, magicDefence: 18, manaRegen: 8, speed: 7, hp: 4, defence: 2, evasion: -3 },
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
        enhancementAt: [2, 4, 6, 7],
        masteryTitle: 'Master Mage',
    },
    {
        knownBy: FLAGS['job:unlocked:mage'],
    },
);
