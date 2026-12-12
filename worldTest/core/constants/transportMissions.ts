import { PLACE_IDS } from './placeIds';
import { defineTransportMission } from '../missions/transport/types';
import type { TransportMissionDefinition } from '../missions/transport/types';
import { JOBS_ID } from '@core/types/jobs';

// The first authored transport missions. Placeholders for the vertical
// slice: camp to the north settlement over the existing single-waypoint
// route. More content belongs here as the feature grows.
export const TRANSPORT_MISSIONS: TransportMissionDefinition[] = [
    defineTransportMission({
        id: 'camp_north_supplies',
        title: 'Camp Supplies',
        originPlaceId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        destinationPlaceId: PLACE_IDS.CAMP,
        waypoints: ['wp_1'],
        sequence: ['nada'],
        placeEvents: [
            {
                id: 'mission_supply_wheel_check',
                title: 'Supply Wagon Inspection',
                rarity: 'rare',
                kind: 'treasure',
                appearances: 2,
                placeIds: [PLACE_IDS.FERGEL_NORTH_SETTLEMENT, PLACE_IDS.CAMP],
                effects: { cargo: { integrity: 10 }, gold: 25 },
                message: 'Quartermaster scouts check the supply wagon axles (+10% integrity, +25 G).',
            },
        ],
        cargo: { maxQuantity: 10 },
        party: { playerSlots: 2 },
        rewards: { perfect: 120, good: 80, bad: 40 },
        commission: 20,
        npcs: [{
            id: 'caravan_guard',
            name: 'Caravan Guard',
            hp: 45,
            level: 2,
            jobId: JOBS_ID.ADVENTURER_JOB,
            equipment: { hand: 'sword' },
        }],
        escorts: [{
            id: 'supply_driver',
            name: 'Supply Driver',
            hp: 30,
            level: 1,
            portrait: 'captain',
            position: 'back',
            attack: 5,
            defence: 3,
            magicDefence: 3,
            speed: 8,
        }],
        reprisal: {
            placeId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
            battle: {
                id: 'camp_reprisal',
                level: 1,
                levelOffset: -2,
                count: 2,
                namePrefix: 'Thug',
            },
        },
    }),
    defineTransportMission({
        id: 'camp_north_escort',
        title: 'Camp Escort',
        originPlaceId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        destinationPlaceId: PLACE_IDS.CAMP,
        waypoints: ['wp_1', 'wp_2'],
        sequence: ['batalla_camp_ambush', 'dialog_camp_ambush'],
        dialogues: {
            camp_ambush: [
                { speaker: 'Bandit', text: 'Hand over the cargo and nobody gets hurt.' },
                { speaker: 'Guard', text: 'Keep moving. We are not stopping.' },
            ],
        },
        cargo: { maxQuantity: 10 },
        party: { playerSlots: 2 },
        rewards: { perfect: 120, good: 80, bad: 40 },
        commission: 20,
        npcs: [{
            id: 'escort_guard',
            name: 'Escort Guard',
            hp: 45,
            level: 2,
            jobId: JOBS_ID.SOLDIER_JOB,
            equipment: { hand: 'sword' },
        }],
        escorts: [{
            id: 'quartermaster_clerk',
            name: 'Clerk',
            hp: 32,
            level: 1,
            portrait: 'captain',
            position: 'back',
            attack: 5,
            defence: 3,
            magicDefence: 4,
            speed: 8,
        }],
    }),
    defineTransportMission({
        id: 'north_faro_long_haul',
        title: 'North to Faro',
        originPlaceId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        destinationPlaceId: PLACE_IDS.FERGEL_FARO,
        // Exact hand-authored road waypoints from mapRoutes.json (`route_19`),
        // showcasing every travel event kind: authored battle, roadside treasure,
        // branching dialogues, cargo hazard, and all 4 marble bag tiers.
        waypoints: ['wp_1', 'wp_2', 'wp_3', 'wp_5', 'wp_6', 'wp_7', 'wp_8', 'wp_9', 'wp_11', 'wp_13'],
        sequence: [
            'nada',
            'batalla_road_warrior_lv3',
            'nada',
            'dialog_faro_checkpoint',
            'nada',
            'common',
            'dialog_coastal_peddler',
            'rare',
            'very_rare',
            'unique',
        ],
        events: {
            wp_3: {
                gold: 30,
                items: [{ itemId: 'head_band', quantity: 1 }],
                message: 'Roadside supply cache found! (+30 G, 1× Headband)',
            },
            wp_6: {
                cargo: { integrity: -10 },
                message: 'Loose stones on the ridge jolt the wagon (-10% cargo integrity).',
            },
        },
        dialogues: {
            faro_checkpoint: [
                {
                    speaker: 'Coastal Warden',
                    portrait: 'captain',
                    side: 'left',
                    text: 'Long road south from the North Settlement. The lighthouse road gets rougher past this ridge.',
                },
                {
                    speaker: 'Caravan Guard',
                    portrait: 'warrior',
                    side: 'right',
                    text: 'We have supplies bound for Faro. Should we pay the ridge toll for a safer lane or push straight through?',
                    choices: [
                        {
                            id: 'faro_checkpoint_toll',
                            label: 'Pay the ridge toll',
                            effects: { gold: -15, cargo: { integrity: 10 } },
                        },
                        {
                            id: 'faro_checkpoint_shortcut',
                            label: 'Take rocky shortcut',
                            effects: { cargo: { integrity: -5 } },
                        },
                    ],
                },
            ],
            coastal_peddler: [
                {
                    speaker: 'Tinker Peddler',
                    portrait: 'mage',
                    side: 'left',
                    text: 'Heading to the lighthouse? My cart has pitch and spare straps if your crates took a beating.',
                },
                {
                    speaker: 'Scout',
                    portrait: 'archer',
                    side: 'right',
                    text: 'We could reinforce the wagon now or grab extra gear for the last stretch.',
                    choices: [
                        {
                            id: 'coastal_peddler_patch',
                            label: 'Patch the wagon',
                            effects: { gold: -10, cargo: { integrity: 15 } },
                        },
                        {
                            id: 'coastal_peddler_charm',
                            label: 'Buy field charm',
                            effects: { gold: -15, items: [{ itemId: 'necklace', quantity: 1 }] },
                        },
                        {
                            id: 'coastal_peddler_pass',
                            label: 'Keep moving',
                        },
                    ],
                },
            ],
        },
        cargo: { maxQuantity: 10 },
        party: { playerSlots: 2 },
        rewards: { perfect: 220, good: 150, bad: 80 },
        loot: [
            { itemId: 'necklace', quantity: 1 },
            { itemId: 'swift_ring', quantity: 1 },
        ],
        commission: 20,
        npcs: [{
            id: 'faro_caravan_guard',
            name: 'Caravan Guard',
            hp: 58,
            level: 3,
            jobId: JOBS_ID.ADVENTURER_JOB,
            equipment: { hand: 'sword' },
        }],
        escorts: [{
            id: 'faro_envoy',
            name: 'Faro Envoy',
            hp: 40,
            level: 2,
            portrait: 'captain',
            position: 'back',
            attack: 6,
            defence: 4,
            magicDefence: 5,
            speed: 9,
        }],
    }),
    defineTransportMission({
        id: 'ai_trial',
        title: 'AI Trial',
        originPlaceId: PLACE_IDS.CAMP,
        destinationPlaceId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        waypoints: ['wp_1'],
        sequence: ['batalla_ai_showcase'],
        cargo: { maxQuantity: 1 },
        party: { playerSlots: 2 },
        rewards: { perfect: 0, good: 0, bad: 0 },
        commission: 0,
    }),
];
