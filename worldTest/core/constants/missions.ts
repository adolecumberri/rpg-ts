import { PLACE_IDS } from './placeIds';
import type { Mission } from '../missions';
import { FLAGS } from './storyFlags';

// ---------------------------------------------------------------------------
// The global mission dictionary: EVERY mission that exists in the app is
// declared here, once, keyed by its id. The MissionManager registers
// from these constants, so the board, the story and the save system
// share the same source of truth. Display conditions live on the
// entries themselves: `requires` (another mission already beaten),
// `requiredFlags` (story flags) and `availableMonths` (a certain time
// of the year).
// ---------------------------------------------------------------------------

export const MISSIONS = {
    // ------------------------------------------------------------------
    // Act 1 story: the east field hunt.
    // ------------------------------------------------------------------

    // The east field hunt: the squad of five (the recruit + four) takes
    // the east field, fights three boars and then four more with no
    // healing between the battles. The spectral boar appears: the squad
    // votes (2 leave, 2 fight) and the recruit breaks the tie. The
    // fight is NOT winnable — retreating (or never engaging) wins the
    // mission; anyone who falls stays behind in the east field.
    caza_menor: {
        id: 'caza_menor',
        title: 'Caza Menor',
        level: 1,
        commission: 0,
        description: 'The east field is open: hunt the boar packs, then answer the squad\'s vote.',
        availableAt: [PLACE_IDS.FERGEL_NORTH_SETTLEMENT],
        details: {
            description: 'The east field runs wild with boars.\n' +
                '\n' +
                'Take four recruits and clear two packs:\n' +
                'three boars, then four more, with no\n' +
                'healing between the hunts.\n' +
                '\n' +
                'The squad\'s vote over the spectral\n' +
                'boar is yours to break.\n' +
                '\n' +
                'Fleeing a fight you cannot win is\n' +
                'a victory.',
            requiredItems: [],
            rewards: [{ itemId: 'hay', quantity: 3 }],
            rewardGold: 30,
            jobXp: 60,
            expedition: { members: 5 },
            cancelable: false,
            placeId: PLACE_IDS.EAST_FIELD,
        },
        steps: [
            {
                id: 'go',
                kind: 'travel',
                placeId: PLACE_IDS.EAST_FIELD,
                allowTravelTo: [PLACE_IDS.EAST_FIELD, PLACE_IDS.CAMP],
            },
            {
                id: 'boars_3',
                kind: 'wait_battle',
                completeOn: ['won', 'lost', 'fled'],
                battle: { fightId: 'boar_trio', placeId: PLACE_IDS.EAST_FIELD },
            },
            {
                id: 'boars_4',
                kind: 'wait_battle',
                completeOn: ['won', 'lost', 'fled'],
                battle: { fightId: 'boar_four', placeId: PLACE_IDS.EAST_FIELD },
                lines: [{ speaker: 'Arturo', text: 'More of them... and nobody has bandaged a wound. Stand fast!' }],
            },
            {
                id: 'vote',
                kind: 'dialogue',
                lines: [
                    { speaker: 'Arturo', text: 'That glow is not natural. My vote: we leave. We are already wounded.' },
                    { speaker: 'Archer', text: 'Leave? We came to hunt. One more boar, spectral or not. I vote we fight.' },
                    { speaker: 'Healer', text: 'Half of us can barely stand. I vote we pull back to camp.' },
                    { speaker: 'Soldier', text: 'And show the captain we ran from a pig? I vote we fight.' },
                    {
                        speaker: 'Captain Rodrigo',
                        text: 'Two to leave, two to fight. Recruit — the vote is yours. What do we do?',
                        choices: [
                            {
                                label: '⚔️ Fight the spectral boar',
                                effects: [
                                    {
                                        kind: 'startFight',
                                        fightId: 'spectral_boar',
                                        placeId: PLACE_IDS.EAST_FIELD,
                                        missionId: 'caza_menor',
                                    },
                                ],
                            },
                            {
                                label: '🏃 Leave the field',
                                effects: [
                                    { kind: 'skipBattle', missionId: 'caza_menor' },
                                    { kind: 'pushChat', chatId: 'caza_spectral_left' },
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                id: 'spectral',
                kind: 'wait_battle',
                completeOn: ['fled', 'won'],
                battle: { fightId: 'spectral_boar', placeId: PLACE_IDS.EAST_FIELD },
            },
            {
                id: 'reward',
                kind: 'reward',
                flags: [FLAGS.CAZA_COMPLETED],
            },
        ],
    },
} satisfies Record<string, Mission>;
