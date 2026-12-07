import { useMemo } from 'react';
import type { WorldSession } from '@core';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';
import { missionToBoard, transportToBoard } from './boardMission';
import type { BoardMission } from './boardMission';

export type MissionsView = {
    placeId: PlaceId | undefined;
    missions: BoardMission[];
};

/** Derives the mission board rows for the session's current place. */
export function missionsViewOf(session: WorldSession): MissionsView {
    const placeId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    if (!placeId) {
        return { placeId: undefined, missions: [] };
    }
    const regularMissions = session.missions.newMissions(placeId);
    const transportMissions = session.transportMissionsList()
        .filter((mission) => mission.originPlaceId === placeId);
    return {
        placeId,
        missions: [
            ...regularMissions.map((mission) =>
                missionToBoard(mission, session.missions.timesCompleted(mission.id) > 0)),
            ...transportMissions.map(transportToBoard),
        ],
    };
}

/** Reactive read model for the mission board screen. */
export function useMissionsView(session: WorldSession): MissionsView {
    const revision = useSessionRevision();
    return useMemo(
        () => missionsViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}
