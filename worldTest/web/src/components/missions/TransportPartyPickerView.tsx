import { useMemo } from 'react';
import type { Character } from '@rpg';
import { buildTransportCrew } from '@core';
import type { TransportMissionDefinition } from '@core/missions/transport/types';
import { SquadPickerView } from '../team/SquadPickerView';
import type { SquadCrewEntry } from '../team/SquadPickerView';

/**
 * Full-screen FFT-style temporary party picker for transport / escort runs.
 * Wraps the shared `SquadPickerView` with the mission's authored crew.
 */
export function TransportPartyPickerView({
    mission,
    teamMembers,
    playerSlots,
    selectedIds,
    onToggleMember,
    onConfirm,
    onCancel,
}: {
    mission: TransportMissionDefinition;
    teamMembers: readonly Character[];
    playerSlots: number;
    selectedIds: readonly string[];
    onToggleMember: (id: string) => void;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const crew = useMemo<SquadCrewEntry[]>(
        () => buildTransportCrew(mission).map((member) => ({
            character: member.character,
            role: member.owner === 'escort' ? 'escort' : 'npc',
            fallbackJobTitle: member.owner === 'escort' ? 'Escort' : 'Caravan Guard',
        })),
        [mission],
    );

    return (
        <SquadPickerView
            title="Party Select"
            confirmLabel="Start Run"
            confirmIcon={{ symbol: 'play_arrow', color: 'var(--gold)' }}
            teamMembers={teamMembers}
            crew={crew}
            maxSlots={playerSlots}
            selectedIds={selectedIds}
            onToggleMember={onToggleMember}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    );
}
