import { useMemo, useRef, useState } from 'react';
import { WorldSession } from '@core';
import { UI_CANVAS } from './config/ui';
import { useUiScale } from './hooks/useUiScale';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRouter } from './router/AppRouter';
import { SessionProvider, useActiveBattle, useSession, useSessionRevision } from './state/session';
import { appStateOf } from './state/sessionAppState';
import { ToastProvider } from './ui/toast';

function AppRoutes() {
    const session = useSession();
    const revision = useSessionRevision();
    const activeBattle = useActiveBattle();
    const appState = useMemo(
        () => appStateOf(session, activeBattle),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision, activeBattle],
    );

    return <AppRouter appState={appState} />;
}

/** The app canvas: every view renders inside UI_CANVAS logical pixels (320x640). */
export default function App() {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const scale = useUiScale(stageRef);
    const [session, setSession] = useState<WorldSession>(() => new WorldSession());

    return (
        <div ref={stageRef} className="app-stage">
            <div
                className="game-canvas"
                style={{
                    width: UI_CANVAS.width,
                    height: UI_CANVAS.height,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                }}
            >
                <ErrorBoundary>
                    <SessionProvider session={session} onReplaceSession={setSession}>
                        <ToastProvider>
                            <AppRoutes />
                        </ToastProvider>
                    </SessionProvider>
                </ErrorBoundary>
            </div>
        </div>
    );
}
