import { useLayoutEffect, useState } from 'react';
import { UI_CANVAS } from '../config/ui';

/**
 * Largest scale that fits the whole logical canvas in the window.
 * Fractional on purpose: the canvas fills as much as possible, and the
 * CSS keeps pixel art crisp.
 */
function computeScale(width: number, height: number): number {
    if (width <= 0 || height <= 0) return 1;
    return Math.min(width / UI_CANVAS.width, height / UI_CANVAS.height);
}

function initialScale(): number {
    if (typeof window === 'undefined') return 1;
    return computeScale(window.innerWidth, window.innerHeight);
}

/** The live canvas scale, re-computed on resize. */
export function useUiScale(): number {
    const [scale, setScale] = useState<number>(initialScale);

    useLayoutEffect(() => {
        const update = () => {
            setScale(computeScale(window.innerWidth, window.innerHeight));
        };

        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    return scale;
}
