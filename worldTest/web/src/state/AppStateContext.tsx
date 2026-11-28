import { createContext, useContext, type ReactNode } from 'react';
import type { AppState } from './appState';
import { EMPTY_APP_STATE } from './appState';

const AppStateContext = createContext<AppState>(EMPTY_APP_STATE);

export function AppStateProvider({
    state = EMPTY_APP_STATE,
    children,
}: {
    state?: AppState;
    children: ReactNode;
}) {
    return (
        <AppStateContext.Provider value={state}>
            {children}
        </AppStateContext.Provider>
    );
}

export function useAppState(): AppState {
    return useContext(AppStateContext);
}
