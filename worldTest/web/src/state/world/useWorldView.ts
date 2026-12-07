import { useMemo } from 'react';
import type { WorldSession } from '@core';
import { useSessionRevision } from '../session';
import type { WorldView } from './worldView';
import { worldViewOf } from './worldAdapter';

/** Derives the live world view whenever session state or placeId changes. */
export function useWorldView(
    session: WorldSession | undefined,
    placeId: string,
): WorldView | undefined {
    const revision = useSessionRevision();
    return useMemo(
        () => session ? worldViewOf(session, placeId) : undefined,
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, placeId, revision],
    );
}
