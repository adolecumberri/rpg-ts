/**
 * Known dialogue/character portrait ids rendered by the web UI.
 */
export const PORTRAIT_IDS = {
    WARRIOR: 'warrior',
    ARCHER: 'archer',
    MAGE: 'mage',
    CAPTAIN: 'captain',
    MERCHANT_MICE: 'merchant_mice',
} as const;

export type PortraitId = typeof PORTRAIT_IDS[keyof typeof PORTRAIT_IDS];
