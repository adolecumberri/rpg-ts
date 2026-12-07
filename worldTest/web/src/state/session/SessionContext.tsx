import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { WorldSession } from '@core';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';

export type SessionTravelResult =
    | { ok: true; placeId: PlaceId }
    | { ok: false; reason?: string };

export type SessionActions = {
    /** Bumps the session revision so views & AppState re-derive from live state. */
    notify: () => void;
    /** Travels via the domain session and notifies subscribers when state changes. */
    travel: (destination: string) => SessionTravelResult;
};

type SessionContextValue = {
    session: WorldSession;
    revision: number;
    actions: SessionActions;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
    session,
    children,
}: {
    session: WorldSession;
    children: ReactNode;
}) {
    const [revision, setRevision] = useState(0);

    const notify = useCallback(() => {
        setRevision((current) => current + 1);
    }, []);

    const travel = useCallback((destination: string): SessionTravelResult => {
        const result = session.travel(destination);
        if (!result.ok) {
            return { ok: false, reason: result.reason };
        }
        notify();
        const target = isPlaceId(destination) ?
            destination :
            isPlaceId(session.currentPlaceId) ?
                session.currentPlaceId :
                undefined;
        if (!target) {
            return { ok: false, reason: `Unknown destination: ${destination}` };
        }
        return { ok: true, placeId: target };
    }, [session, notify]);

    const value = useMemo<SessionContextValue>(() => ({
        session,
        revision,
        actions: { notify, travel },
    }), [session, revision, notify, travel]);

    return (
        <SessionContext.Provider value={value}>
            {children}
        </SessionContext.Provider>
    );
}

function useSessionContext(): SessionContextValue {
    const value = useContext(SessionContext);
    if (!value) {
        throw new Error('useSession must be used inside SessionProvider.');
    }
    return value;
}

export function useSession(): WorldSession {
    return useSessionContext().session;
}

export function useSessionRevision(): number {
    return useSessionContext().revision;
}

export function useSessionActions(): SessionActions {
    return useSessionContext().actions;
}
