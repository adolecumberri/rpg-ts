import type { Character } from '@rpg';
import type { NPC, Place } from '@core';

export type FallenEntry = {
    character: Character;
    daysLeft: number;
};

export type PlaceMissionMarker = {
    missionId: string;
    title: string;
};

/** What a world screen and its place sub-views need to render. */
export type WorldView = {
    place: Place;
    npcs: readonly NPC[];
    corpses: readonly FallenEntry[];
    fountainCandidates: readonly FallenEntry[];
    livingParty: readonly Character[];
    activeMissions: readonly PlaceMissionMarker[];
    battleReadyMissions: readonly PlaceMissionMarker[];
    shopClosedIds: ReadonlySet<string>;
};
