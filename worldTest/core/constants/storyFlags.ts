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
    // @deprecated
    FARM_UNLOCKED: 'farm_unlocked',
    // @deprecated

    HAY_FIELD_UNLOCKED: 'hay_field_unlocked',
    // @deprecated

    NORTH_SETTLEMENT_UNLOCKED: 'north_settlement_unlocked',
    // @deprecated
    SOUTH_BEACH_UNLOCKED: 'south_beach_unlocked',
    // @deprecated
    EAST_FIELD_UNLOCKED: 'east_field_unlocked',
    // @deprecated
    FARO_UNLOCKED: 'faro_unlocked',
    // Act 1 story markers: the opening, the branch choice and the
    // training trail.
    // @deprecated
    NEW_GAME: 'new_game',
    // @deprecated
    BRANCH_CHOSEN: 'branch_chosen',
    // @deprecated
    BRANCH_ARCHER: 'branch_archer',
    // @deprecated
    BRANCH_SOLDIER: 'branch_soldier',
    // @deprecated
    BRANCH_MAGE: 'branch_mage',
    // @deprecated
    MAP_UNLOCKED: 'map_unlocked',
    // @deprecated
    CAZA_COMPLETED: 'caza_completed',
    // The Pirate job exists only after its discovery mission.
    // @deprecated
    PIRATE_KNOWN: 'pirate_known',


    //TODO: BORRAR TODO LO DE ARRIBA CUANDO LIMPIE EL CODIGO.

    "job:unlocked:soldier": "unlocked_soldier",
    "job:unlocked:archer": "unlocked_archer",
    "job:unlocked:mage": "unlocked_mage",
    "job:unlocked:pirate": "unlocked_pirate",


} as const;

export type FlagId = typeof FLAGS[keyof typeof FLAGS];
