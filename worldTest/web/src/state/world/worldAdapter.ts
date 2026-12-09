import { PLACES_BY_ID } from '@core';
import type { WorldSession } from '@core';
import { isPlaceId } from '../../utils/places';
import type { WorldView } from './worldView';

/** Derives the full read model for one place (NPCs, corpses, fountain, missions). */
export function worldViewOf(
    session: WorldSession,
    placeId: string,
): WorldView | undefined {
    if (!isPlaceId(placeId)) return undefined;
    const place = PLACES_BY_ID[placeId];
    if (!place) return undefined;

    const shopClosedIds = new Set<string>();
    for (const action of place.actions) {
        if (action.kind === 'shop' && session.shopClosed(action.shopId ?? '')) {
            shopClosedIds.add(action.shopId ?? action.id);
        }
    }

    return {
        place,
        npcs: session.npcsAt(placeId),
        corpses: session.corpsesAt(placeId),
        fountainCandidates: session.fountainCandidates(),
        livingParty: session.roster.activeCharacters().filter((character) => character.stats.hp > 0),
        activeMissions: session.activeMissionsAt(placeId),
        battleReadyMissions: session.battleReadyMissionsAt(placeId),
        shopClosedIds,
    };
}
