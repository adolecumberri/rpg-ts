import type { ItemId } from '../constants/items';
import { PlaceId } from '../constants/placeIds';
import { FLAGS } from '../constants/storyFlags';

// Fixed values of Act 1: starting place, economy, and job-change test defaults.

export const START_CONFIG: {
    startPlaceId: PlaceId;
    startingGold: number;
    startingItems: readonly ItemId[];
    startingFlags: readonly string[];
} = {
    startPlaceId: 'fergel_north_settlement',
    startingGold: 100,
    // 2 items per equipment category (espadas, escudos, arcos, varas, cascos, ropa, accesorios).
    startingItems: [
        'sword',
        'knife',
        'shield',
        'spike_shield',
        'bow',
        'longbow',
        'staff',
        'arcane_staff',
        'head_band',
        'wizard_hat',
        'iron_chestplate',
        'leather_armor',
        'necklace',
        'swift_ring',
        'potion',
        'potion',
        'ether',
        'fire_flask',
    ],
    startingFlags: [
        FLAGS.NEW_GAME,
        FLAGS.MAP_UNLOCKED,
        FLAGS.MET_MERCHANT_MICE,
        FLAGS['job:unlocked:soldier'],
        FLAGS['job:unlocked:archer'],
        FLAGS['job:unlocked:mage'],
    ],
} as const;
