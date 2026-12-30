import { PLACE_IDS } from '../constants/placeIds';
// Fixed values of the story fights: reusable battle definitions built
// with the character generator, plus outcome hooks that receive the
// mission that triggered them (onLose handles the failed attempt).
import { characterGenerator } from '../generators/characterGenerator';
import { generatedFight } from '../generators/battleGenerator';
import { CREATURES } from '../constants/creatures';
import { ARCHER_JOB, MAGE_JOB, SOLDIER_JOB } from '../constants/jobs';
import { BRUTE_AI, GUARDIAN_AI, HEALER_AI, HEXER_AI } from '../combat/combatAi';

export type { FightDefinition, FightMission } from '../combat/fightTypes';
import type { FightDefinition } from '../combat/fightTypes';

export const FIGHTS = {
    // AI showcase: one enemy for each authored combat personality. The
    // explicit skill lists make the behavior selection visible (debuff,
    // cover, heal, physical damage).
    ai_showcase: {
        id: 'ai_showcase',
        mode: 'turn',
        placeId: PLACE_IDS.CAMP,
        enemies: () => [
            characterGenerator({
                job: SOLDIER_JOB,
                level: 3,
                id: 'ai_brute',
                name: 'Brute',
                position: 'front',
                ai: BRUTE_AI,
                skills: ['stand', 'derribo', 'shield_bash'],
            }),
            characterGenerator({
                job: MAGE_JOB,
                level: 3,
                id: 'ai_hexer',
                name: 'Hexer',
                position: 'center',
                ai: HEXER_AI,
                skills: ['escorbuto', 'perno_magico', 'healing_whispers'],
            }),
            characterGenerator({
                job: SOLDIER_JOB,
                level: 3,
                id: 'ai_guardian',
                name: 'Guardian',
                position: 'front',
                ai: GUARDIAN_AI,
                skills: ['stand', 'cover', 'shield_bash'],
            }),
            characterGenerator({
                job: MAGE_JOB,
                level: 3,
                id: 'ai_healer',
                name: 'Healer',
                position: 'back',
                ai: HEALER_AI,
                skills: ['healing_whispers', 'nature_salve', 'cure'],
            }),
        ],
    },

    // The authored mission battle used by the transport vertical slice.
    camp_ambush: {
        id: 'camp_ambush',
        mode: 'turn',
        placeId: PLACE_IDS.CAMP,
        enemies: () => [
            characterGenerator({ job: SOLDIER_JOB, level: 2, id: 'ambush_soldier', name: 'Road Bandit', position: 'front' }),
            characterGenerator({ job: ARCHER_JOB, level: 2, id: 'ambush_archer', name: 'Road Archer', position: 'back' }),
        ],
    },

    // Scalable road ambush: enemies anchor to the launching mission's conceptual level.
    road_bandits: generatedFight({
        id: 'road_bandits',
        mode: 'turn',
        placeId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        level: 5,
        levelOffset: -1,
        count: 2,
        jobs: [SOLDIER_JOB, ARCHER_JOB],
        namePrefix: 'Road Bandit',
    }),

    // Long-haul transport encounter: a lone Lv.3 warrior blocking the road to Faro.
    road_warrior_lv3: {
        id: 'road_warrior_lv3',
        mode: 'turn',
        placeId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        enemies: () => [
            characterGenerator({
                job: SOLDIER_JOB,
                level: 3,
                id: 'faro_road_warrior',
                name: 'Road Warrior',
                position: 'front',
                ai: GUARDIAN_AI,
            }),
        ],
    },

    // The dev training dummy: a damage sponge for testing attacks,
    // skills and fatigue. It never fights back and belongs to no story.
    dev_dummy: {
        id: 'dev_dummy',
        mode: 'turn',
        placeId: PLACE_IDS.FARM,
        enemies: () => [
            characterGenerator({ creature: CREATURES.dummy, level: 1, id: 'training_dummy', position: 'front' }),
        ],
    },

    // ------------------------------------------------------------------
    // Act 1 · the Sparring: the starting squad (the recruit + the two
    // teammates) fights an Order soldier, archer and mage together.
    // Losing carries no penalty; a WIN leaves the class flags in the
    // story memory.
    // ------------------------------------------------------------------
    // ------------------------------------------------------------------
    // Act 1 · "Caza menor": the east field packs (3 cows, then 4 more
    // with no healing between the hunts) and the spectral boar nobody
    // should fight.
    // ------------------------------------------------------------------
    boar_trio: {
        id: 'boar_trio',
        mode: 'hybrid',
        placeId: PLACE_IDS.EAST_FIELD,
        enemies: () => [
            characterGenerator({ creature: CREATURES.cow, level: 1, id: 'cow_a', position: 'front' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_b', position: 'front' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_c', position: 'center' }),
        ],
    },
    boar_four: {
        id: 'boar_four',
        mode: 'hybrid',
        placeId: PLACE_IDS.EAST_FIELD,
        enemies: () => [
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_d', position: 'front' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_e', position: 'front' }),
            characterGenerator({ creature: CREATURES.cow, level: 3, id: 'cow_f', position: 'center' }),
            characterGenerator({ creature: CREATURES.cow, level: 3, id: 'cow_g', position: 'back' }),
        ],
    },
    spectral_boar: {
        id: 'spectral_boar',
        mode: 'hybrid',
        placeId: PLACE_IDS.EAST_FIELD,
        enemies: () => [
            characterGenerator({ creature: CREATURES.spectral_boar, level: 2, id: 'spectral_boar' }),
        ],
        // The hunt is NOT winnable: engaging and losing fails the
        // mission (fleeing is the victory the step waits for).
        onLose: (mission) => mission?.fail(),
    },
} satisfies Record<string, FightDefinition>;

export type FightId = keyof typeof FIGHTS;

export function isFightId(id: string): id is FightId {
    return Object.prototype.hasOwnProperty.call(FIGHTS, id);
}

export function getFight(id: string): FightDefinition | undefined {
    return isFightId(id) ? FIGHTS[id] : undefined;
}
