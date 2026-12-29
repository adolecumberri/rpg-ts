import { AFFINITY_ID } from '@core/types/affinities';
import { jobBonusesFromWeights } from '../../config/growth';
import { Affinity } from '../../affinities/Affinity';

// Placeholder default affinity ("Test Gate") until canon Puertas are authored.
// Weights (25 pts): hp 6 (+24), attack 5 (+5), magic 5 (+7.5),
// defence 3 (+1.5), magicDefence 3 (+1.5), speed 3 (+1.5).
export const TEST_GATE_AFFINITY = new Affinity(
    AFFINITY_ID.TEST_GATE,
    'Test Gate',
    jobBonusesFromWeights({
        hp: 6,
        attack: 5,
        magic: 5,
        defence: 3,
        magicDefence: 3,
        speed: 3,
    }),
    {
        activationSkillId: 'open_gate',
        awakenedStatusName: 'Gate Opened',
        skills: [
            { skillId: 'fire_breath', atAffinityLevel: 1, maxLevel: 1 },
            { skillId: 'perception', atAffinityLevel: 3, maxLevel: 1 },
            { skillId: 'fast_draw', atAffinityLevel: 5, maxLevel: 1 },
        ],
        enhancementAt: [2, 5, 8, 10],
    },
);
