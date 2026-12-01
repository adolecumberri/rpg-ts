import { useMemo } from 'react';
import type { WorldSession } from '@core';
import type { WorldView } from './worldView';
import { worldViewOf } from './worldAdapter';

/** Reactivity lands later; for now it derives the view per render. */
export function useWorldView(
    session: WorldSession | undefined,
    placeId: string,
): WorldView | undefined {
    return useMemo(
        () => session ? worldViewOf(session, placeId) : undefined,
        [session, placeId],
    );
}
