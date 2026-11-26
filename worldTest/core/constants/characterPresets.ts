import { ARCHER_JOB, MAGE_JOB, SOLDIER_JOB } from './jobs';
import type { CharacterGeneratorConfig } from '../generators/characterGenerator';
import { BRUTE_AI, GUARDIAN_AI, HEXER_AI } from '../combat/combatAi';

export type CharacterPresetId = "brute_warrior" | "hexer_mage" | "guardian";

export type CharacterPreset = {
    id: CharacterPresetId;
    name: string;
    description: string;
    build: CharacterGeneratorConfig;
};

/**
 * Authored character presets. Each one is a complete build: stats come
 * from the generator, the job kit from the job, the second-job skills,
 * passives and loadout are fixed here, and the combat personality is an
 * explicit AI profile.
 */
export const CHARACTER_PRESETS: Record<CharacterPresetId, CharacterPreset> = {
    brute_warrior: {
        id: 'brute_warrior',
        name: 'Brute Warrior',
        description: 'Sword and shield, pressure and executions.',
        build: {
            id: 'brute_warrior',
            name: 'Brute Warrior',
            job: SOLDIER_JOB,
            level: 3,
            jobLevel: 3,
            jobSkillLevels: { disarm: 1, stand: 2, shield_bash: 1 },
            secondaryJobId: ARCHER_JOB.id,
            secondaryJobLevel: 2,
            secondaryJobSkillLevels: { foot_shot: 1 },
            passiveSlots: [null, null],
            loadout: [{ slot: 'hand', itemId: 'sword' }],
            ai: BRUTE_AI,
        },
    },
    hexer_mage: {
        id: 'hexer_mage',
        name: 'Hexer Mage',
        description: 'Perno Magico, healing and a secondary soldier debuff.',
        build: {
            id: 'hexer_mage',
            name: 'Hexer Mage',
            job: MAGE_JOB,
            level: 3,
            jobLevel: 3,
            jobSkillLevels: { perno_magico: 2, healing_whispers: 2, astra: 1 },
            secondaryJobId: SOLDIER_JOB.id,
            secondaryJobLevel: 2,
            secondaryJobSkillLevels: { disarm: 1 },
            passiveSlots: [null, null],
            ai: HEXER_AI,
        },
    },
    guardian: {
        id: 'guardian',
        name: 'Guardian',
        description: 'Front-line buffer and protector.',
        build: {
            id: 'guardian',
            name: 'Guardian',
            job: SOLDIER_JOB,
            level: 4,
            jobLevel: 4,
            jobSkillLevels: { disarm: 1, stand: 3, shield_bash: 2 },
            secondaryJobId: MAGE_JOB.id,
            secondaryJobLevel: 2,
            secondaryJobSkillLevels: { healing_whispers: 1 },
            passiveSlots: ['captain_discipline', null],
            loadout: [
                { slot: 'hand', itemId: 'sword' },
            ],
            ai: GUARDIAN_AI,
        },
    },
};
