import { UI_CANVAS } from './config/ui';
import { useUiScale } from './hooks/useUiScale';
import { AppRouter } from './router/AppRouter';

/** The app canvas: every view renders inside UI_CANVAS logical pixels. */
export default function App() {
    const scale = useUiScale();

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
                {<AppRouter />}
            </div>
        </div >
    );
}
