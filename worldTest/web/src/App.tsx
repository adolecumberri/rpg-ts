import { useMemo } from 'react';
import { WorldSession } from '@core';
import { UI_CANVAS } from './config/ui';
import { useUiScale } from './hooks/useUiScale';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRouter } from './router/AppRouter';
import { SessionProvider, useSession, useSessionRevision } from './state/session';
import { appStateOf } from './state/sessionAppState';

function AppRoutes() {
    const session = useSession();
    const revision = useSessionRevision();
    const appState = useMemo(
        () => appStateOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );

    return <AppRouter appState={appState} />;
}

/** The app canvas: every view renders inside UI_CANVAS logical pixels (320x640). */
export default function App() {
    const scale = useUiScale();
    const session = useMemo(() => new WorldSession(), []);

    return (
        <div
            className="centered"
            style={{
                width: '100vw',
                height: '100vh',
            }}
        >
            <div
                style={{
                    position: 'relative',
                    flex: 'none',
                    overflow: 'hidden',
                    background: 'var(--bg-darker)',
                    transformOrigin: 'center center',
                    width: UI_CANVAS.width,
                    height: UI_CANVAS.height,
                    transform: `scale(${scale})`,
                    imageRendering: 'pixelated',
                }}
            >
                <ErrorBoundary>
                    <SessionProvider session={session}>
                        <AppRoutes />
                    </SessionProvider>
                </ErrorBoundary>
            </div>
        </div>
    );
}
