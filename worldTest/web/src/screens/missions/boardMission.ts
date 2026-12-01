import type { Mission } from '@core';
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

export function missionToBoard(mission: Mission, repeat: boolean): BoardMission {
    return {
        id: mission.id,
        title: mission.title,
        level: mission.level ?? 1,
        days: mission.daysAvailable !== undefined ? `${mission.daysAvailable}d` : '—',
        commission: mission.commission ?? 0,
        repeat,
        kind: 'mission',
    };
}

export function transportToBoard(mission: TransportMissionDefinition): BoardMission {
    return {
        id: mission.id,
        title: mission.title,
        level: 1,
        days: '—',
        commission: mission.commission,
        repeat: false,
        kind: 'transport',
    };
}
