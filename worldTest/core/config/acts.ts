import type { ActDefinition } from '../story';
import { FLAGS } from '../constants/storyFlags';

// ---------------------------------------------------------------------------
// Act 1 · El Fergel Este: Phase 1 -> Phase 2 spine.
// Completing all 6 Phase 1 Core missions (in any order) unlocks Phase 2
// ("The Lord's Farm"), which also cancels Harvest via its forbiddenFlags.
// ---------------------------------------------------------------------------
export const PHASE_1_CORE_FLAGS = [
    FLAGS.CORE_MISION_INICIAL,
    FLAGS.CORE_TRANSPORTE_AL_NORTE,
    FLAGS.CORE_LETTER_TO_MY_FAMILY,
    FLAGS.CORE_SPARRING,
    FLAGS.CORE_PUZZLE_XYZ,
    FLAGS.CORE_SOSPECHA_ALQUIMISTAS,
] as const;

export const ACTS: ActDefinition[] = [
    {
        id: 'act_1_phase_1',
        name: 'Act 1 · Phase 1 — The Beginning',
        startWhen: { flags: { any: [FLAGS.NEW_GAME] } },
        completeWhen: { flags: { all: [...PHASE_1_CORE_FLAGS] } },
        events: [],
        onComplete: [
            { kind: 'setFlag', flag: FLAGS.PHASE_2_UNLOCKED },
        ],
    },
];
