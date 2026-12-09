import { PLACE_IDS } from './placeIds';
import type { TransportMissionDefinition } from '../missions/transport/types';
import { JOBS_ID } from '@core/types/jobs';

// The first authored transport missions. Placeholders for the vertical
// slice: camp to the north settlement over the existing single-waypoint
// route. More content belongs here as the feature grows.
export const TRANSPORT_MISSIONS: TransportMissionDefinition[] = [
    {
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
        npcs: [{ id: 'caravan_guard', name: 'Caravan Guard', hp: 40, level: 2, jobId: JOBS_ID.SOLDIER_JOB, equipment: { hand: 'sword', } }],
        escorts: 1,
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
    },
    {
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
            hp: 40,
            level: 2,
            jobId: JOBS_ID.SOLDIER_JOB,
            equipment: { hand: 'sword', },
        }],
        escorts: 1,
    },
    {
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
    },
];
