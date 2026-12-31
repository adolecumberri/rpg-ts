// The story flags dictionary: named markers a mission leaves in the
// save when its reward step completes, so other content can ask "did X
// happen?" (dialogues, gated offers, place locks...). The constant
// identifiers are the code-side API; the string values are what gets
// serialized — they stay lowercase so old saves keep working.
//
// One flag per place: every place's lock checks its OWN flag, and the
// story opens them one by one. The dictionaries test fails on magic
// strings (same guard as the place locks).

export const FLAGS = {
    // Place unlock flags.
    FARM_UNLOCKED: 'farm_unlocked',
    HAY_FIELD_UNLOCKED: 'hay_field_unlocked',
    NORTH_SETTLEMENT_UNLOCKED: 'north_settlement_unlocked',
    SOUTH_BEACH_UNLOCKED: 'south_beach_unlocked',
    EAST_FIELD_UNLOCKED: 'east_field_unlocked',
    FARO_UNLOCKED: 'faro_unlocked',

    // Story & phase markers.
    NEW_GAME: 'new_game',
    MAP_UNLOCKED: 'map_unlocked',
    CAZA_COMPLETED: 'caza_completed',
    PHASE_2_UNLOCKED: 'phase_2_unlocked',

    // Act 1 emitter discovery flags.
    MET_MERCHANT_MICE: 'met_merchant_mice',
    MET_ALAS_AMARILLAS: 'met_alas_amarillas',
    MET_GUISCARD: 'met_guiscard',
    MET_GALAHAD: 'met_galahad',
    MET_SAN_JORGE_GUILLERM: 'met_san_jorge_guillerm',
    MET_BEN: 'met_ben',
    MET_MILO: 'met_milo',
    MET_RAZI: 'met_razi',
    MET_HOSPUR: 'met_hospur',
    MET_THE_BRUTES: 'met_the_brutes',
    MET_THE_GENIES: 'met_the_genies',
    MET_GRUPO_RATONES: 'met_grupo_ratones',

    // Act 1 · Phase 1 Core mission completion flags (all 6 unlock Phase 2).
    CORE_MISION_INICIAL: 'core_mision_inicial',
    CORE_TRANSPORTE_AL_NORTE: 'core_transporte_al_norte',
    CORE_LETTER_TO_MY_FAMILY: 'core_letter_to_my_family',
    CORE_SPARRING: 'core_sparring',
    CORE_PUZZLE_XYZ: 'core_puzzle_xyz',
    CORE_SOSPECHA_ALQUIMISTAS: 'core_sospecha_alquimistas',

    // Job unlock flags.
    'job:unlocked:soldier': 'unlocked_soldier',
    'job:unlocked:archer': 'unlocked_archer',
    'job:unlocked:mage': 'unlocked_mage',
    'job:unlocked:pirate': 'unlocked_pirate',
    'job:unlocked:thief': 'unlocked_thief',
} as const;

export type FlagId = typeof FLAGS[keyof typeof FLAGS];
