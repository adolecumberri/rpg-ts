import type { WorldSession } from '@core';
import type { AppState } from './appState';
import { isPlaceId } from '../utils/places';
import type { PlaceId } from '../utils/places';

/** The AppState derived from the live session. */
export function appStateOf(session: WorldSession): AppState {
    return {
        screen: { kind: 'world', placeId: session.currentPlaceId as PlaceId },
        has: {
            place: (id) => isPlaceId(id),
            shop: () => false,
            combat: () => false,
            character: () => false,
            mission: () => false,
            dialog: () => false,
        },
    };
}
