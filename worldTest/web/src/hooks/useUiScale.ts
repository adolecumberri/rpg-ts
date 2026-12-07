import { useLayoutEffect, useState } from 'react';
import { UI_CANVAS } from '../config/ui';
import { DEFAULT_UI_SCALE } from '../constants/ui';

/**
 * Largest scale that fits the whole logical canvas in the window.
 * Fractional on purpose: the canvas fills as much as possible, and the
 * CSS keeps pixel art crisp.
 */
function computeScale(width: number, height: number): number {
    if (width <= 0 || height <= 0) return DEFAULT_UI_SCALE;
    return Math.min(width / UI_CANVAS.width, height / UI_CANVAS.height);
}

function initialScale(): number {
    if (typeof window === 'undefined') return DEFAULT_UI_SCALE;
    return computeScale(window.innerWidth, window.innerHeight);
}

/** The live canvas scale, re-computed on resize and mirrored to --ui-scale. */
export function useUiScale(): number {
    const [scale, setScale] = useState<number>(initialScale);

    useLayoutEffect(() => {
        const update = () => {
            const next = computeScale(window.innerWidth, window.innerHeight);
            document.documentElement.style.setProperty('--ui-scale', String(next));
            setScale(next);
        };

        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    return scale;
}
