/**
 * The engine's place ids. This is the dictionary every reference should
 * use; `PLACES` in world.ts remains the content source of truth.
 */
export const PLACE_IDS = {
    CAMP: 'camp',
    FARM: 'farm',
    HAY_FIELD: 'hay_field',
    FERGEL_NORTH_SETTLEMENT: 'fergel_north_settlement',
    PLAYA_SUR: 'playa_sur',
    EAST_FIELD: 'east_field',
    FERGEL_FARO: 'fergel_faro',
} as const;

export type PlaceId = typeof PLACE_IDS[keyof typeof PLACE_IDS];
