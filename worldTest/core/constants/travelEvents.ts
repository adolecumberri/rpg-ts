import { PLACE_IDS } from './placeIds';
import type { TravelEventBag } from '../missions/transport/events';

/**
 * Authored travel marble bag events across all four rarity tiers.
 * Each event declares its `appearances` (how many marbles it puts into its bag)
 * and optional `placeIds` restricting where it can trigger.
 */
export const TRAVEL_EVENTS: TravelEventBag = {
    common: [
        {
            id: 'road_stray_boars',
            title: 'Stray Boars',
            rarity: 'common',
            kind: 'battle',
            appearances: 4,
            fightId: 'boar_trio',
            message: 'Wild boars block the dirt trail!',
        },
        {
            id: 'road_dropped_pouch',
            title: 'Dropped Coin Pouch',
            rarity: 'common',
            kind: 'treasure',
            appearances: 3,
            effects: { gold: 18 },
            message: 'You spot a weathered coin pouch by the roadside (+18 G).',
        },
        {
            id: 'road_quiet_breeze',
            title: 'Quiet Stretch',
            rarity: 'common',
            kind: 'nothing',
            appearances: 3,
            message: 'The road ahead is calm and clear.',
        },
        {
            id: 'north_muddy_rut',
            title: 'North Muddy Rut',
            rarity: 'common',
            kind: 'nothing',
            appearances: 2,
            placeIds: [PLACE_IDS.FERGEL_NORTH_SETTLEMENT, PLACE_IDS.CAMP],
            effects: { cargo: { integrity: -5 } },
            message: 'A deep rut near the northern ridge jolts the wagon (-5% cargo integrity).',
        },
    ],
    rare: [
        {
            id: 'road_bandit_ambush',
            title: 'Highway Ambush',
            rarity: 'rare',
            kind: 'battle',
            appearances: 2,
            fightId: 'camp_ambush',
            message: 'Highwaymen spring out from the brush!',
        },
        {
            id: 'road_abandoned_crate',
            title: 'Abandoned Supply Crate',
            rarity: 'rare',
            kind: 'treasure',
            appearances: 2,
            effects: { gold: 45, items: [{ itemId: 'potion', quantity: 1 }] },
            message: 'A forgotten supply crate yields 45 G and a Potion.',
        },
        {
            id: 'camp_patrol_aid',
            title: 'Order Patrol Escort',
            rarity: 'rare',
            kind: 'treasure',
            appearances: 1,
            placeIds: [PLACE_IDS.CAMP, PLACE_IDS.FERGEL_NORTH_SETTLEMENT],
            effects: { cargo: { integrity: 15 } },
            message: 'An Order patrol helps brace the wagon (+15% cargo integrity).',
        },
    ],
    very_rare: [
        {
            id: 'road_alpha_herd',
            title: 'Alpha Boar Stampede',
            rarity: 'very_rare',
            kind: 'battle',
            appearances: 1,
            fightId: 'boar_four',
            message: 'A massive herd of boars charges down the ridge!',
        },
        {
            id: 'road_smuggler_stash',
            title: 'Smuggler Stash',
            rarity: 'very_rare',
            kind: 'treasure',
            appearances: 1,
            effects: { gold: 110, items: [{ itemId: 'swift_ring', quantity: 1 }] },
            message: 'Hidden beneath a hollow tree: 110 G and a Swift Ring.',
        },
    ],
    unique: [
        {
            id: 'unique_wandering_peddler_cache',
            title: 'Lost Merchant Strongbox',
            rarity: 'unique',
            kind: 'treasure',
            appearances: 1,
            placeIds: [PLACE_IDS.FERGEL_NORTH_SETTLEMENT, PLACE_IDS.CAMP],
            effects: { gold: 200 },
            message: 'A one-of-a-kind merchant strongbox lies untouched by the stones (+200 G).',
        },
    ],
};
