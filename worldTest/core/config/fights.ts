// Fixed values of the story fights: reusable battle definitions built
// with the character generator, plus outcome hooks that receive the
// mission that triggered them (onLose handles the failed attempt).
import { characterGenerator } from '../generators/characterGenerator';
import { CREATURES } from '../constants/creatures';
import { ARCHER_JOB, HEALER_JOB, SOLDIER_JOB } from '../constants/jobs';
import { FLAGS } from '../constants/storyFlags';

export type { FightDefinition, FightMission } from '../combat/fightTypes';
import type { FightDefinition } from '../combat/fightTypes';

export const FIGHTS: Record<string, FightDefinition> = {
    // The authored mission battle used by the transport vertical slice.
    camp_ambush: {
        id: 'camp_ambush',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({ job: SOLDIER_JOB, level: 2, id: 'ambush_soldier', name: 'Road Bandit' }),
            characterGenerator({ job: ARCHER_JOB, level: 2, id: 'ambush_archer', name: 'Road Archer' }),
        ],
    },

    // The dev training dummy: a damage sponge for testing attacks,
    // skills and fatigue. It never fights back and belongs to no story.
    dev_dummy: {
        id: 'dev_dummy',
        mode: 'turn',
        placeId: 'farm',
        enemies: () => [
            characterGenerator({ creature: CREATURES.dummy, level: 1, id: 'training_dummy' }),
        ],
    },

    // ------------------------------------------------------------------
    // Act 1 · the Sparring: the starting squad (the recruit + the two
    // teammates) fights an Order soldier, archer and mage together.
    // Losing carries no penalty; a WIN leaves the class flags in the
    // story memory.
    // ------------------------------------------------------------------
    sparring_squad: {
        id: 'sparring_squad',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({ job: SOLDIER_JOB, level: 3, id: 'sparring_soldier', name: 'Order Soldier' }),
            characterGenerator({ job: ARCHER_JOB, level: 3, id: 'sparring_archer', name: 'Order Archer' }),
            characterGenerator({ job: HEALER_JOB, level: 3, id: 'sparring_mage', name: 'Order Mage' }),
        ],
        onWin: (mission) => {
            mission?.takeFlag(FLAGS.TRAINING_WON_SOLDIER);
            mission?.takeFlag(FLAGS.TRAINING_WON_ARCHER);
            mission?.takeFlag(FLAGS.TRAINING_WON_MAGE);
        },
    },

    sparring_soldier: {
        id: 'sparring_soldier',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({ job: SOLDIER_JOB, level: 2, id: 'sparring_soldier', name: 'Order Soldier' }),
        ],
        enemyIds: ['soldier_0'],
        onWin: (mission) => mission?.takeFlag(FLAGS.TRAINING_WON_SOLDIER),
    },
    sparring_mage: {
        id: 'sparring_mage',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({ job: HEALER_JOB, level: 2, id: 'sparring_mage', name: 'Order Mage' }),
        ],
        enemyIds: ['healer_0'],
        onWin: (mission) => mission?.takeFlag(FLAGS.TRAINING_WON_MAGE),
    },
    sparring_archer: {
        id: 'sparring_archer',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({ job: ARCHER_JOB, level: 2, id: 'sparring_archer', name: 'Order Archer' }),
        ],
        enemyIds: ['archer_0'],
        onWin: (mission) => mission?.takeFlag(FLAGS.TRAINING_WON_ARCHER),
    },
    sparring_captain: {
        id: 'sparring_captain',
        mode: 'turn',
        placeId: 'camp',
        enemies: () => [
            characterGenerator({
                job: SOLDIER_JOB,
                level: 4,
                id: 'sparring_captain',
                name: 'Captain Rodrigo',
                // The captain's passive: applied as a status at battle start.
                skills: ['captain_discipline'],
            }),
        ],
        onWin: (mission) => mission?.takeFlag(FLAGS.TRAINING_WON_CAPTAIN),
    },

    // ------------------------------------------------------------------
    // Act 1 · "Caza menor": the east field packs (3 cows, then 4 more
    // with no healing between the hunts) and the spectral boar nobody
    // should fight.
    // ------------------------------------------------------------------
    boar_trio: {
        id: 'boar_trio',
        mode: 'hybrid',
        placeId: 'east_field',
        enemies: () => [
            characterGenerator({ creature: CREATURES.cow, level: 1, id: 'cow_a' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_b' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_c' }),
        ],
    },
    boar_four: {
        id: 'boar_four',
        mode: 'hybrid',
        placeId: 'east_field',
        enemies: () => [
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_d' }),
            characterGenerator({ creature: CREATURES.cow, level: 2, id: 'cow_e' }),
            characterGenerator({ creature: CREATURES.cow, level: 3, id: 'cow_f' }),
            characterGenerator({ creature: CREATURES.cow, level: 3, id: 'cow_g' }),
        ],
    },
    spectral_boar: {
        id: 'spectral_boar',
        mode: 'hybrid',
        placeId: 'east_field',
        enemies: () => [
            characterGenerator({ creature: CREATURES.spectral_boar, level: 2, id: 'spectral_boar' }),
        ],
        // The hunt is NOT winnable: engaging and losing fails the
        // mission (fleeing is the victory the step waits for).
        onLose: (mission) => mission?.fail(),
    },
};
