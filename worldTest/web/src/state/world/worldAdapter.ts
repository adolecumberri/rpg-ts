import { PLACES_BY_ID } from '@core';
import type { WorldSession } from '@core';
import type { WorldView } from './worldView';

/** The minimal read model: one place plus its live NPCs. */
export function worldViewOf(
    session: WorldSession,
    placeId: string,
): WorldView | undefined {
    const place = PLACES_BY_ID[placeId];
    if (!place) return undefined;
    return { place, npcs: session.npcsAt(placeId) };
}
