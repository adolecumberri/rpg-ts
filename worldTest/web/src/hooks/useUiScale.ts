import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { UI_CANVAS } from '../config/ui';
import { DEFAULT_UI_SCALE } from '../constants/ui';

/**
 * Largest scale that fits the whole logical canvas in the live viewport.
 * Fractional on purpose: the canvas fills as much as possible, and the
 * CSS keeps pixel art crisp.
 */
function computeScale(width: number, height: number): number {
    if (width <= 0 || height <= 0) return DEFAULT_UI_SCALE;
    return Math.min(width / UI_CANVAS.width, height / UI_CANVAS.height);
}

function measureViewport(stage: HTMLElement | null): { width: number; height: number } {
    if (typeof window === 'undefined') {
        return { width: UI_CANVAS.width, height: UI_CANVAS.height };
    }
    const stageWidth = stage && stage.clientWidth > 0 ? stage.clientWidth : window.innerWidth;
    const stageHeight = stage && stage.clientHeight > 0 ? stage.clientHeight : window.innerHeight;
    const vv = window.visualViewport;
    if (vv && vv.width > 0 && vv.height > 0 && vv.scale <= 1.01) {
        return {
            width: Math.min(stageWidth, vv.width),
            height: Math.min(stageHeight, vv.height),
        };
    }
    return { width: stageWidth, height: stageHeight };
}

function initialScale(): number {
    if (typeof window === 'undefined') return DEFAULT_UI_SCALE;
    const { width, height } = measureViewport(null);
    return computeScale(width, height);
}

/**
 * The live canvas scale, re-computed on stage resize, visualViewport resize,
 * window resize, and orientation change, and mirrored to --ui-scale.
 */
export function useUiScale(stageRef?: RefObject<HTMLElement | null>): number {
    const [scale, setScale] = useState<number>(initialScale);

    useLayoutEffect(() => {
        const stage = stageRef?.current ?? null;
        const update = () => {
            const { width, height } = measureViewport(stage);
            const next = computeScale(width, height);
            document.documentElement.style.setProperty('--ui-scale', String(next));
            setScale(next);
        };

        update();
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        const vv = window.visualViewport;
        vv?.addEventListener('resize', update);

        const observer = stage && typeof ResizeObserver !== 'undefined' ?
            new ResizeObserver(update) :
            null;
        if (observer && stage) observer.observe(stage);

        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('orientationchange', update);
            vv?.removeEventListener('resize', update);
            observer?.disconnect();
        };
    }, [stageRef]);

    return scale;
}
