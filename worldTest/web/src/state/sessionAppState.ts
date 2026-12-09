import { FIGHTS, PLACES_BY_ID, resolveFight } from '@core';
import type { WorldSession } from '@core';
import type { AppState } from './appState';
import type { PendingBattle } from './session';
import { isPlaceId } from '../utils/places';

/** The AppState derived from the live session and any active battle. */
export function appStateOf(session: WorldSession, activeBattle?: PendingBattle | null): AppState {
    const placeId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    const traveling = Boolean(session.activeTransportRun());
    return {
        screen: activeBattle ?
            { kind: 'combat', combatId: activeBattle.fightId } :
            traveling ?
                { kind: 'travel' } :
                placeId ?
                    { kind: 'world', placeId } :
                    undefined,
        has: {
            place: (id) => isPlaceId(id),
            missionBoard: (targetPlaceId) => {
                if (!isPlaceId(targetPlaceId)) return false;
                return PLACES_BY_ID[targetPlaceId].actions.some((action) => action.kind === 'mission_board');
            },
            shop: (targetPlaceId, shopId) => {
                if (!isPlaceId(targetPlaceId)) return false;
                const place = PLACES_BY_ID[targetPlaceId];
                return place.actions.some(
                    (action) => action.kind === 'shop' && (action.shopId ?? action.id) === shopId,
                );
            },
            combat: (id) => Boolean(
                activeBattle?.fightId === id ||
                Object.prototype.hasOwnProperty.call(FIGHTS, id) ||
                resolveFight(id),
            ),
            character: (id) => Boolean(session.team.getCharacter(id) || session.roster.has(id)),
            mission: (id) => Boolean(
                session.missions.mission(id) ||
                session.transportMissionsList().some((mission) => mission.id === id),
            ),
            dialog: () => Boolean(session.messages.peek()),
        },
    };
}
