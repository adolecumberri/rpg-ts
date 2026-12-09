import { useMemo } from 'react';
import { PLACES_BY_ID } from '@core';
import type { WorldSession } from '@core';
import type { PlaceMissionTabId } from '../../constants/missions';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';
import { missionToBoard, ownedMissionToBoard, transportToBoard } from './boardMission';
import type { BoardMission } from './boardMission';

export type PlayerMissionsView = {
    missions: readonly BoardMission[];
};

export type PlaceMissionsView = {
    placeId: PlaceId | undefined;
    placeName: string;
    byTab: Record<PlaceMissionTabId, readonly BoardMission[]>;
};

/** Player's own accepted missions (regular + transport). */
export function playerMissionsViewOf(session: WorldSession): PlayerMissionsView {
    const today = session.calendar.totalDays();
    const acceptedRegular = session.missions.ownedMissions().map((runner) =>
        ownedMissionToBoard(runner, session.missions.mission(runner.missionId()), today));
    const acceptedTransport = session.transportMissionsList()
        .filter((mission) => Boolean(session.transportMissionInstance(mission.id)))
        .map(transportToBoard);

    return {
        missions: [...acceptedRegular, ...acceptedTransport],
    };
}

/** Place mission board: New and Other (out-of-season) missions offered at one place. */
export function placeMissionsViewOf(session: WorldSession, rawPlaceId: string): PlaceMissionsView {
    const placeId = isPlaceId(rawPlaceId) ? rawPlaceId : undefined;
    if (!placeId) {
        return {
            placeId: undefined,
            placeName: rawPlaceId,
            byTab: { new: [], other: [] },
        };
    }

    const newRegular = session.missions.newMissions(placeId).map((mission) =>
        missionToBoard(mission, session.missions.timesCompleted(mission.id) > 0));
    const newTransport = session.transportMissionsList()
        .filter((mission) => (
            mission.originPlaceId === placeId &&
            !session.transportMissionInstance(mission.id)
        ))
        .map(transportToBoard);

    const otherRegular = session.missions.otherMissions(placeId).map((mission) => {
        const until = session.missions.daysUntilAvailable(mission.id);
        return missionToBoard(
            mission,
            session.missions.timesCompleted(mission.id) > 0,
            until !== undefined ? `${until}d` : '—',
        );
    });

    return {
        placeId,
        placeName: PLACES_BY_ID[placeId].name,
        byTab: {
            new: [...newRegular, ...newTransport],
            other: otherRegular,
        },
    };
}

/** Reactive read model for the player's accepted missions (`/missions`). */
export function usePlayerMissionsView(session: WorldSession): PlayerMissionsView {
    const revision = useSessionRevision();
    return useMemo(
        () => playerMissionsViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}

/** Reactive read model for a place's mission board (`/world/:placeId/missions`). */
export function usePlaceMissionsView(session: WorldSession, placeId: string): PlaceMissionsView {
    const revision = useSessionRevision();
    return useMemo(
        () => placeMissionsViewOf(session, placeId),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, placeId, revision],
    );
}
