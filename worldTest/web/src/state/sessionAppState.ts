import { PLACES_BY_ID } from '@core';
import type { WorldSession } from '@core';
import type { AppState } from './appState';
import { isPlaceId } from '../utils/places';

/** The AppState derived from the live session. */
export function appStateOf(session: WorldSession): AppState {
    const placeId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    return {
        screen: placeId ? { kind: 'world', placeId } : undefined,
        has: {
            place: (id) => isPlaceId(id),
            shop: (targetPlaceId, shopId) => {
                if (!isPlaceId(targetPlaceId)) return false;
                const place = PLACES_BY_ID[targetPlaceId];
                return place.actions.some(
                    (action) => action.kind === 'shop' && (action.shopId ?? action.id) === shopId,
                );
            },
            combat: () => false,
            character: (id) => Boolean(session.team.getCharacter(id) || session.roster.has(id)),
            mission: (id) => Boolean(
                session.missions.mission(id) ||
                session.transportMissionsList().some((mission) => mission.id === id),
            ),
            dialog: () => false,
        },
    };
}
