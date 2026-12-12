import type { Character } from '@rpg';
import type { NPC, Place } from '@core';

export type PlaceMissionMarker = {
    missionId: string;
    title: string;
};

/** What a world screen needs to render for one place. */
export type WorldView = {
    place: Place;
    npcs: readonly NPC[];
    livingParty: readonly Character[];
    activeMissions: readonly PlaceMissionMarker[];
    battleReadyMissions: readonly PlaceMissionMarker[];
    shopClosedIds: ReadonlySet<string>;
};
