import {
    MAP_HEIGHT,
    MAP_WIDTH,
    MAX_MASK_COLOR_DISTANCE,
    REGIONS,
} from '../../constants/map';
import type { RegionId } from '../../constants/map';

export { MAP_HEIGHT, MAP_WIDTH };

export type MaskData = {
    /** Per-pixel region index + 1 (0 = transparent / unknown color). */
    indexData: Uint8Array;
    regionIds: string[];
};

/** A mask load failure with a stable type for UI retry handling. */
export class MaskLoadError extends Error {
    constructor(message: string, readonly cause?: unknown) {
        super(message);
        this.name = 'MaskLoadError';
    }
}

function hexToRgb(hex: string): [number, number, number] {
    const value = parseInt(hex.replace('#', ''), 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

type RegionColor = { id: string; r: number; g: number; b: number };

function nearestRegionIndex(r: number, g: number, b: number, colors: RegionColor[]): number {
    let best = 0;
    let bestDistance = Number.MAX_VALUE;
    for (let index = 0; index < colors.length; index++) {
        const color = colors[index];
        const distance = Math.abs(color.r - r) + Math.abs(color.g - g) + Math.abs(color.b - b);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = index + 1;
        }
    }
    return bestDistance <= MAX_MASK_COLOR_DISTANCE ? best : 0;
}

/** Loads an image (used for the mask, band art, and overlay sprites). */
export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Could not load image: ${src}`));
        image.src = src;
    });
}

/** Guarded 2D canvas context accessor. */
export function context2d(
    canvas: HTMLCanvasElement,
    options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
    const ctx = canvas.getContext('2d', options);
    if (!ctx) throw new Error('Canvas 2D is not available.');
    return ctx;
}

/**
 * Loads the region mask into an offscreen canvas once and flattens it
 * into a per-pixel region index (O(1) hit tests).
 */
export async function loadMaskData(src: string): Promise<MaskData> {
    try {
        return await loadMaskDataUnchecked(src);
    } catch (error) {
        throw new MaskLoadError(`Could not load the map mask: ${src}`, error);
    }
}

async function loadMaskDataUnchecked(src: string): Promise<MaskData> {
    const image = await loadImage(src);
    const canvas = document.createElement('canvas');
    canvas.width = MAP_WIDTH;
    canvas.height = MAP_HEIGHT;
    const ctx = context2d(canvas, { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, MAP_WIDTH, MAP_HEIGHT);
    const imageData = ctx.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT);

    const colors: RegionColor[] = REGIONS.map((region) => {
        const [r, g, b] = hexToRgb(region.maskColor);
        return { id: region.id, r, g, b };
    });
    const regionIds: string[] = ['', ...colors.map((color) => color.id)];

    const total = MAP_WIDTH * MAP_HEIGHT;
    const indexData = new Uint8Array(total);
    const source = imageData.data;
    for (let pixel = 0; pixel < total; pixel++) {
        const offset = pixel * 4;
        if (source[offset + 3] === 0) continue;
        indexData[pixel] = nearestRegionIndex(source[offset], source[offset + 1], source[offset + 2], colors);
    }
    return { indexData, regionIds };
}

/** The region under a logical coordinate (O(1) index read). */
export function regionAt(mask: MaskData, x: number, y: number): RegionId | null {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= MAP_WIDTH || yi >= MAP_HEIGHT) return null;
    const index = mask.indexData[yi * MAP_WIDTH + xi];
    return index === 0 ? null : mask.regionIds[index] as RegionId;
}
