import type { Mission, MissionRunner } from '@core';
import type { TransportMissionDefinition } from '@core/missions/transport/types';

export type BoardMissionKind = 'mission' | 'transport';

/** The common row shape of the mission board. */
export type BoardMission = {
    id: string;
    title: string;
    level: number;
    days: string;
    commission: number;
    repeat: boolean;
    kind: BoardMissionKind;
};

export function missionToBoard(
    mission: Mission,
    repeat: boolean,
    daysOverride?: string,
): BoardMission {
    return {
        id: mission.id,
        title: mission.title,
        level: mission.level ?? 1,
        days: daysOverride ?? (mission.daysAvailable !== undefined ? `${mission.daysAvailable}d` : '—'),
        commission: mission.commission ?? 0,
        repeat,
        kind: 'mission',
    };
}

export function ownedMissionToBoard(
    runner: MissionRunner,
    mission: Mission | undefined,
    today: number,
): BoardMission {
    return {
        id: runner.missionId(),
        title: runner.title(),
        level: mission?.level ?? 1,
        days: runner.deadlineDay !== undefined ?
            `${Math.max(0, runner.deadlineDay - today)}d` :
            '—',
        commission: mission?.commission ?? 0,
        repeat: false,
        kind: 'mission',
    };
}

export function transportToBoard(mission: TransportMissionDefinition): BoardMission {
    return {
        id: mission.id,
        title: mission.title,
        level: mission.level ?? 1,
        days: '—',
        commission: mission.commission,
        repeat: false,
        kind: 'transport',
    };
}
