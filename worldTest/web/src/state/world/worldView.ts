import type { NPC, Place } from '@core';

/** What a world screen shows: one place and its people. */
export type WorldView = {
    place: Place;
    npcs: NPC[];
};
