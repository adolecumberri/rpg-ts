import { useMemo } from 'react';
import { WorldSession } from '@core';
import { UI_CANVAS } from './config/ui';
import { useUiScale } from './hooks/useUiScale';
import { AppRouter } from './router/AppRouter';
import { SessionProvider } from './state/session';
import { appStateOf } from './state/sessionAppState';

/** The app canvas: every view renders inside UI_CANVAS logical pixels. */
export default function App() {
    const scale = useUiScale();
    const session = useMemo(() => new WorldSession(), []);
    const appState = useMemo(() => appStateOf(session), [session]);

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
                    position: "relative",
                    flex: "none",
                    overflow: "hidden",
                    background: "#7c7c7c",
                    transformOrigin: "center center",
                    width: UI_CANVAS.width,
                    height: UI_CANVAS.height,
                    // transform: `scale(${scale})`,
                    imageRendering: 'pixelated',
                }}
            >
                {<SessionProvider session={session}><AppRouter appState={appState} /></SessionProvider>}
            </div>
        </div >
    );
}
