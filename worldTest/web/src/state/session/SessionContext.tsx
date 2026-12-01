import { createContext, useContext, type ReactNode } from 'react';
import type { WorldSession } from '@core';

const SessionContext = createContext<WorldSession | null>(null);

export function SessionProvider({
    session,
    children,
}: {
    session: WorldSession;
    children: ReactNode;
}) {
    return (
        <SessionContext.Provider value={session}>
            {children}
        </SessionContext.Provider>
    );
}

export function useSession(): WorldSession {
    const session = useContext(SessionContext);
    if (!session) {
        throw new Error('useSession must be used inside SessionProvider.');
    }
    return session;
}
