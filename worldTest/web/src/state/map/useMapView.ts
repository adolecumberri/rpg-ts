import { useMemo } from 'react';
import { PLACES_BY_ID, choiceSubtitleAtKnowledge, transportChoiceKey } from '@core';
import type { TravelTarget, WorldSession } from '@core';
import type {
    TransportMissionDefinition,
    TransportMissionInstance,
} from '@core/missions/transport/types';
import {
    COMMITTED_ROUTE_GRAPH,
    COMMITTED_WAYPOINT_BY_ID,
    findRoute,
    isMapPlaceId,
    MAP_PLACE_BY_ID,
} from '../../constants/map';
import type { MapPlace, RoutePoint } from '../../constants/map';
import type { ResolvedTransportDialogue } from '../missions';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';

export type MapMissionMarker = {
    missionId: string;
    title: string;
    kind: 'regular' | 'transport';
};

export type ActiveMapTransport = {
    instance: TransportMissionInstance;
    mission: TransportMissionDefinition;
    originName: string;
    destinationName: string;
    originPoint: RoutePoint | null;
    destinationPoint: RoutePoint | null;
    /** Full ordered polyline: origin -> hand-authored road waypoints -> destination. */
    routePoints: readonly RoutePoint[];
    totalLegs: number;
    pendingDialogue: ResolvedTransportDialogue | null;
};

export type MapView = {
    currentPlaceId: PlaceId | undefined;
    currentPlaceName: string;
    currentMapPlace: MapPlace | null;
    targets: readonly TravelTarget[];
    targetByPlaceId: ReadonlyMap<string, TravelTarget>;
    hiddenPlaceIds: Set<string>;
    reachablePlaceIds: Set<string>;
    missionPlaceIds: ReadonlySet<string>;
    missionsByPlaceId: ReadonlyMap<string, readonly MapMissionMarker[]>;
    routePlaceIds: readonly string[] | null;
    routePoints: readonly RoutePoint[] | null;
    routeProgress: number;
    statusSuffix: string | null;
    activeTransport: ActiveMapTransport | null;
};

/** Derives all map visibility, travel rules, mission markers, and active route state. */
export function mapViewOf(session: WorldSession): MapView {
    const currentPlaceId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    const currentPlaceName = currentPlaceId ?
        PLACES_BY_ID[currentPlaceId].name :
        session.currentPlace.name;
    const currentMapPlace = MAP_PLACE_BY_ID[session.currentPlaceId] ?? null;

    const targets = session.travelTargets();
    const targetByPlaceId = new Map<string, TravelTarget>();
    const hiddenPlaceIds = new Set<string>();
    const allowedPlaceIds = new Set<string>();

    for (const target of targets) {
        targetByPlaceId.set(target.placeId, target);
        if (target.hidden) hiddenPlaceIds.add(target.placeId);
        if (target.allowed) allowedPlaceIds.add(target.placeId);
    }

    const missionsByPlace = new Map<string, MapMissionMarker[]>();
    const addMissionMarker = (placeId: string | undefined, marker: MapMissionMarker) => {
        if (!placeId) return;
        const list = missionsByPlace.get(placeId) ?? [];
        if (!list.some((entry) => entry.missionId === marker.missionId)) {
            list.push(marker);
            missionsByPlace.set(placeId, list);
        }
    };

    for (const runner of session.missions.activeMissions()) {
        const step = runner.current();
        const stepBattlePlaceId = step && 'battle' in step ? step.battle?.placeId : undefined;
        const detailsPlaceId = session.missions.mission(runner.missionId())?.details?.placeId;
        const placeId = runner.targetPlaceId() ?? stepBattlePlaceId ?? detailsPlaceId;
        addMissionMarker(placeId, {
            missionId: runner.missionId(),
            title: runner.title(),
            kind: 'regular',
        });
    }

    for (const instance of session.transportMissions.all()) {
        if (instance.status !== 'accepted' && instance.status !== 'running') continue;
        const definition = session.transportMissions.mission(instance.missionId);
        if (!definition) continue;
        const placeId = instance.status === 'running' ?
            definition.destinationPlaceId :
            definition.originPlaceId;
        addMissionMarker(placeId, {
            missionId: definition.id,
            title: definition.title,
            kind: 'transport',
        });
    }

    const missionPlaceIds = new Set<string>(missionsByPlace.keys());

    const run = session.activeTransportRun();
    const runMission = run ? session.transportMissions.mission(run.missionId) : undefined;
    const reprisal = session.reprisals.at(session.currentPlaceId);

    const placeAnchorOf = (placeId: string): { x: number; y: number } | null => {
        const entry = MAP_PLACE_BY_ID[placeId];
        if (!entry) return null;
        return entry.marker ?? { x: entry.x, y: entry.y };
    };
    const placeNameOf = (placeId: string): string => (
        isPlaceId(placeId) ? PLACES_BY_ID[placeId].name : placeId
    );

    const resolveMissionRoutePoints = (mission: TransportMissionDefinition): RoutePoint[] => {
        const originPoint = placeAnchorOf(mission.originPlaceId);
        const destinationPoint = placeAnchorOf(mission.destinationPlaceId);
        if (!originPoint || !destinationPoint) return [];

        const resolvedWaypoints: RoutePoint[] = [];
        let allWaypointsFound = true;
        for (const waypointId of mission.waypoints) {
            const point = COMMITTED_WAYPOINT_BY_ID.get(waypointId);
            if (!point) {
                allWaypointsFound = false;
                break;
            }
            resolvedWaypoints.push({ x: point.x, y: point.y });
        }
        if (allWaypointsFound && resolvedWaypoints.length === mission.waypoints.length) {
            return [originPoint, ...resolvedWaypoints, destinationPoint];
        }

        if (isMapPlaceId(mission.originPlaceId) && isMapPlaceId(mission.destinationPlaceId)) {
            const found = findRoute(
                COMMITTED_ROUTE_GRAPH,
                mission.originPlaceId,
                mission.destinationPlaceId,
            );
            if (found && found.points.length >= 2) {
                return found.points;
            }
        }
        return [originPoint, destinationPoint];
    };

    const routePlaceIds = runMission ?
        [runMission.originPlaceId, runMission.destinationPlaceId] :
        null;
    const resolvedRoutePoints = runMission ? resolveMissionRoutePoints(runMission) : null;
    const totalLegs = runMission ? Math.max(1, runMission.waypoints.length + 1) : 1;
    const routeProgress = run && runMission ?
        Math.min(1, run.cursor / totalLegs) :
        0;

    let activeTransport: ActiveMapTransport | null = null;
    if (run && runMission) {
        const rawLines = run.pendingDialogueId ?
            runMission.dialogues?.[run.pendingDialogueId] :
            undefined;
        const pendingDialogue: ResolvedTransportDialogue | null =
            run.pendingDialogueId && rawLines && rawLines.length > 0 ?
                {
                    id: run.pendingDialogueId,
                    lines: rawLines.map((line, lineIndex) => ({
                        line,
                        choices: (line.choices ?? []).map((choice, choiceIndex) => {
                            const choiceKey = transportChoiceKey(
                                runMission.id,
                                run.pendingDialogueId!,
                                lineIndex,
                                choiceIndex,
                                choice.id,
                            );
                            const knowledge = session.choiceKnowledgeOf(choiceKey);
                            return {
                                choice,
                                choiceKey,
                                knowledge,
                                sub: choiceSubtitleAtKnowledge(
                                    choice,
                                    knowledge,
                                    (id) => session.itemTable.get(id)?.name ?? id,
                                ),
                                disabled: choice.requires ? !session.conditionHolds(choice.requires) : false,
                            };
                        }),
                    })),
                } :
                null;
        activeTransport = {
            instance: run,
            mission: runMission,
            originName: placeNameOf(runMission.originPlaceId),
            destinationName: placeNameOf(runMission.destinationPlaceId),
            originPoint: placeAnchorOf(runMission.originPlaceId),
            destinationPoint: placeAnchorOf(runMission.destinationPlaceId),
            routePoints: resolvedRoutePoints ?? [],
            totalLegs,
            pendingDialogue,
        };
    }

    const statusSuffix = activeTransport ?
        `Traveling to ${activeTransport.destinationName}` :
        reprisal ?
            'Reprisal pending' :
            null;

    return {
        currentPlaceId,
        currentPlaceName,
        currentMapPlace,
        targets,
        targetByPlaceId,
        hiddenPlaceIds,
        reachablePlaceIds: runMission ? new Set([runMission.destinationPlaceId]) : allowedPlaceIds,
        missionPlaceIds,
        missionsByPlaceId: missionsByPlace,
        routePlaceIds,
        routePoints: resolvedRoutePoints,
        routeProgress,
        statusSuffix,
        activeTransport,
    };
}

/** Reactive read model for the world map screen. */
export function useMapView(session: WorldSession): MapView {
    const revision = useSessionRevision();
    return useMemo(
        () => mapViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}
