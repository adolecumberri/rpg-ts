import type { TransportMissionDefinition } from '../missions/transport/types';

// The first authored transport missions. Placeholders for the vertical
// slice: camp to the north settlement over the existing single-waypoint
// route. More content belongs here as the feature grows.
export const TRANSPORT_MISSIONS: TransportMissionDefinition[] = [
    {
        id: 'camp_north_supplies',
        title: 'Camp Supplies',
        originPlaceId: 'camp',
        destinationPlaceId: 'fergel_north_settlement',
        waypoints: ['wp_1'],
        sequence: ['nada'],
        cargo: { maxQuantity: 10 },
        party: { playerSlots: 2 },
        rewards: { perfect: 120, good: 80, bad: 40 },
        loot: [{ itemId: 'farmer_outfit', quantity: 1 }],
        commission: 20,
        npcs: [{ id: 'caravan_guard', name: 'Caravan Guard', hp: 40, level: 2, jobId: 'soldier' }],
        escorts: 1,
        reprisal: {
            placeId: 'camp',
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
        originPlaceId: 'camp',
        destinationPlaceId: 'fergel_north_settlement',
        waypoints: ['wp_1'],
        sequence: ['batalla_camp_ambush'],
        cargo: { maxQuantity: 10 },
        party: { playerSlots: 2 },
        rewards: { perfect: 120, good: 80, bad: 40 },
        commission: 20,
        npcs: [{ id: 'escort_guard', name: 'Escort Guard', hp: 40, level: 2, jobId: 'soldier' }],
        escorts: 1,
    },
];
