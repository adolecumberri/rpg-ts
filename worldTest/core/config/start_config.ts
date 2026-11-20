import { PlaceId } from '../constants/placeIds';

// Fixed values of Act 1: the Order camp. The player starts at the camp
// as a fresh recruit; the branch choice decides their class.

export const START_CONFIG: { startPlaceId: PlaceId } = {
    startPlaceId: 'fergel_north_settlement',

} as const;
