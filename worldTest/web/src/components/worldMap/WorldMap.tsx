import { PLACE_IDS } from '@core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import aguaNubesSrc from '../../../../assets/maps/agua_nubes.webp';
import mapaSrc from '../../../../assets/maps/mapa.webp';
import regionMaskSrc from '../../../../assets/maps/mapa_detalles.webp';
import indicatorSrc from '../../../../assets/maps/icons/map_indicator.webp';
import {
    BAND_FADE_MS,
    COPY_COORDS_FEEDBACK_MS,
    DETAILS_ENTER_ZOOM,
    DETAILS_LEAVE_ZOOM,
    HOVER_FADE_MS,
    HOVER_RGB,
    MAP_DEFAULT_ZOOM,
    MAP_DRAG_THRESHOLD,
    MAP_HEIGHT,
    MAP_MAX_ZOOM,
    MAP_MIN_ZOOM,
    MAP_PLACE_BY_ID,
    MAP_PLACES,
    MAP_WHEEL_STEP,
    MAP_WIDTH,
    MAP_ZOOM_LEVELS,
    MARKER_SPRITE,
    PLACE_SELECT_RGB,
    REGION_BY_ID,
    REGION_FIT_MARGIN,
    REGIONS,
    ROUTE_LINE_DASH,
    ROUTE_LINE_WIDTH,
    SELECT_RGB,
} from '../../constants/map';
import type { MapPlace, RegionId } from '../../constants/map';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { context2d, loadImage, loadMaskData, regionAt } from './mask';
import type { MaskData } from './mask';
import './WorldMap.css';

type Band = 'regions' | 'details';
type Camera = { x: number; y: number; zoom: number };
type Point = { x: number; y: number };
type Rgb = readonly [number, number, number];

type Gesture =
    | {
        type: 'pan';
        pointerId: number;
        start: Point;
        camX: number;
        camY: number;
        moved: boolean;
    }
    | {
        type: 'pinch';
        startDist: number;
        startZoom: number;
        startMid: Point;
        startT: Point;
        startW: number;
        startH: number;
    };

type TintTarget = { src: string; x: number; y: number; center: boolean };
type TintFrame = { canvas: HTMLCanvasElement; left: number; top: number };

const clampZoom = (zoom: number): number => Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom));

function snapZoom(zoom: number): number {
    const clamped = clampZoom(zoom);
    let best: number = MAP_ZOOM_LEVELS[0];
    let bestDistance = Number.MAX_VALUE;
    for (const level of MAP_ZOOM_LEVELS) {
        const distance = Math.abs(level - clamped);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = level;
        }
    }
    return best;
}

function steppedZoom(zoom: number, direction: number): number {
    let index = 0;
    let bestDistance = Number.MAX_VALUE;
    for (let i = 0; i < MAP_ZOOM_LEVELS.length; i++) {
        const distance = Math.abs(MAP_ZOOM_LEVELS[i] - zoom);
        if (distance < bestDistance) {
            bestDistance = distance;
            index = i;
        }
    }
    const next = Math.min(MAP_ZOOM_LEVELS.length - 1, Math.max(0, index + direction));
    return MAP_ZOOM_LEVELS[next];
}

function nextBand(current: Band, zoom: number): Band {
    if (zoom >= DETAILS_ENTER_ZOOM) return 'details';
    if (zoom <= DETAILS_LEAVE_ZOOM) return 'regions';
    return current;
}

function initialCameraFor(currentLocationId: string | null): Camera {
    const target = (currentLocationId ? MAP_PLACE_BY_ID[currentLocationId] : undefined) ??
        MAP_PLACE_BY_ID[PLACE_IDS.CAMP];
    return {
        x: target ? target.x : MAP_WIDTH / 2,
        y: target ? target.y : MAP_HEIGHT / 2,
        zoom: MAP_DEFAULT_ZOOM,
    };
}

let maskCache: Promise<MaskData> | null = null;

function cachedMask(): Promise<MaskData> {
    if (!maskCache) {
        maskCache = loadMaskData(regionMaskSrc).catch((error) => {
            maskCache = null;
            throw error;
        });
    }
    return maskCache;
}

function clearMaskCache(): void {
    maskCache = null;
}

const revealCaches = new Map<string, Promise<HTMLCanvasElement>>();

function cachedReveal(src: string): Promise<HTMLCanvasElement> {
    let cached = revealCaches.get(src);
    if (!cached) {
        cached = loadImage(src).then((image) => {
            const canvas = document.createElement('canvas');
            canvas.width = MAP_WIDTH;
            canvas.height = MAP_HEIGHT;
            const ctx = context2d(canvas);
            ctx.drawImage(image, 0, 0);
            return canvas;
        }).catch((error) => {
            revealCaches.delete(src);
            throw error;
        });
        revealCaches.set(src, cached);
    }
    return cached;
}

function clipReveal(
    art: HTMLCanvasElement,
    indexData: Uint8Array,
    ids: string[],
    discovered: Set<string>,
): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = MAP_WIDTH;
    out.height = MAP_HEIGHT;
    const ctx = context2d(out);
    const alpha = ctx.createImageData(MAP_WIDTH, MAP_HEIGHT);
    const total = MAP_WIDTH * MAP_HEIGHT;
    for (let pixel = 0; pixel < total; pixel++) {
        const index = indexData[pixel];
        const revealed = index !== 0 && discovered.has(ids[index]);
        const offset = pixel * 4;
        alpha.data[offset] = 255;
        alpha.data[offset + 1] = 255;
        alpha.data[offset + 2] = 255;
        alpha.data[offset + 3] = revealed ? 255 : 0;
    }
    const temp = document.createElement('canvas');
    temp.width = MAP_WIDTH;
    temp.height = MAP_HEIGHT;
    const tempCtx = context2d(temp);
    tempCtx.putImageData(alpha, 0, 0);
    ctx.drawImage(art, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(temp, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    return out;
}

function drawReveal(
    canvas: HTMLCanvasElement | null,
    revealed: Partial<Record<Band, HTMLCanvasElement>>,
    from: Band,
    to: Band,
    progress: number,
) {
    if (!canvas) return;
    const ctx = context2d(canvas);
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    if (progress <= 0) {
        const fromArt = revealed[from];
        if (fromArt) ctx.drawImage(fromArt, 0, 0);
        return;
    }
    if (progress >= 1) {
        const toArt = revealed[to];
        if (toArt) ctx.drawImage(toArt, 0, 0);
        return;
    }
    const fromArt = revealed[from];
    const toArt = revealed[to];
    if (fromArt) {
        ctx.globalAlpha = 1 - progress;
        ctx.drawImage(fromArt, 0, 0);
    }
    if (toArt) {
        ctx.globalAlpha = progress;
        ctx.drawImage(toArt, 0, 0);
    }
    ctx.globalAlpha = 1;
}

const mapImageCaches = new Map<string, Promise<HTMLImageElement>>();

function cachedMapImage(src: string): Promise<HTMLImageElement> {
    let cached = mapImageCaches.get(src);
    if (!cached) {
        cached = loadImage(src);
        mapImageCaches.set(src, cached);
    }
    return cached;
}

function tintCanvas(image: HTMLImageElement, rgb: Rgb, alpha: number): HTMLCanvasElement {
    const temp = document.createElement('canvas');
    temp.width = image.naturalWidth;
    temp.height = image.naturalHeight;
    const tempCtx = context2d(temp);
    tempCtx.drawImage(image, 0, 0);
    tempCtx.globalCompositeOperation = 'source-atop';
    tempCtx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha / 255})`;
    tempCtx.fillRect(0, 0, temp.width, temp.height);
    return temp;
}

async function buildTintFrame(target: TintTarget, rgb: Rgb, alpha: number): Promise<TintFrame | null> {
    try {
        const image = await cachedMapImage(target.src);
        const left = target.center ? target.x - Math.floor(image.naturalWidth / 2) : target.x;
        const top = target.center ? target.y - Math.floor(image.naturalHeight / 2) : target.y;
        return { canvas: tintCanvas(image, rgb, alpha), left, top };
    } catch {
        return null;
    }
}

function drawFrames(ctx: CanvasRenderingContext2D, frames: TintFrame[], weight: number) {
    if (weight <= 0) return;
    ctx.globalAlpha = weight;
    for (const frame of frames) {
        ctx.drawImage(frame.canvas, frame.left, frame.top);
    }
    ctx.globalAlpha = 1;
}

async function buildRegionsBand(discovered: Set<string>): Promise<HTMLCanvasElement> {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_WIDTH;
    canvas.height = MAP_HEIGHT;
    const ctx = context2d(canvas);
    for (const region of REGIONS) {
        if (!region.image || !discovered.has(region.id)) continue;
        try {
            const image = await cachedMapImage(region.image.src);
            ctx.drawImage(
                image,
                region.position.x - Math.floor(image.naturalWidth / 2),
                region.position.y - Math.floor(image.naturalHeight / 2),
            );
        } catch {
            // Missing region image stays fogged.
        }
    }
    return canvas;
}

const locationSizes = new Map<string, { w: number; h: number }>();

function PlaceImage({ place, hovered }: { place: MapPlace; hovered: boolean }) {
    const image = place.image ?? '';
    const [size, setSize] = useState<{ w: number; h: number } | null>(
        () => locationSizes.get(image) ?? null,
    );

    return (
        <div
            className={`worldmap-location${hovered ? ' worldmap-location--hovered' : ''}`}
            style={size ? {
                left: place.x - Math.floor(size.w / 2),
                top: place.y - Math.floor(size.h / 2),
                width: size.w,
                height: size.h,
            } : { left: place.x, top: place.y, visibility: 'hidden' }}
        >
            <img
                className="worldmap-location-image"
                src={image}
                alt={place.name}
                onLoad={(event) => {
                    const measured = {
                        w: event.currentTarget.naturalWidth,
                        h: event.currentTarget.naturalHeight,
                    };
                    locationSizes.set(image, measured);
                    setSize(measured);
                }}
            />
        </div>
    );
}

function MissionMarker({ x, y, offset = false }: { x: number; y: number; offset?: boolean }) {
    return (
        <div
            className="worldmap-mission-marker"
            aria-label="Active mission"
            style={{
                left: x + (offset ? 14 : 0),
                top: y - (offset ? 16 : 12),
            }}
        >
            <Typography variant="title" size="inherit" className="worldmap-mission-glyph">
                !
            </Typography>
        </div>
    );
}

let indicatorNaturalSize: { w: number; h: number } | null = null;

function IndicatorMarker({ x, y }: { x: number; y: number }) {
    const [size, setSize] = useState<{ w: number; h: number } | null>(() => indicatorNaturalSize);
    return (
        <div
            className="worldmap-indicator"
            style={size ? {
                left: Math.round(x - size.w / 2),
                top: Math.round(y - size.h),
                width: size.w,
                height: size.h,
            } : { left: x, top: y, visibility: 'hidden' }}
        >
            <img
                className="worldmap-indicator-image"
                src={indicatorSrc}
                alt="You are here"
                onLoad={(event) => {
                    const image = event.currentTarget;
                    const measured = { w: image.naturalWidth, h: image.naturalHeight };
                    indicatorNaturalSize = measured;
                    setSize(measured);
                }}
            />
        </div>
    );
}

function drawRegionOverlay(
    ctx: CanvasRenderingContext2D,
    mask: MaskData,
    targetId: string,
    rgb: Rgb,
    fillAlpha: number,
    withOutline: boolean,
) {
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    const total = MAP_WIDTH * MAP_HEIGHT;
    const targetIndex = mask.regionIds.indexOf(targetId);
    if (targetIndex === -1) return;
    const isTarget = new Uint8Array(total);
    for (let pixel = 0; pixel < total; pixel++) {
        if (mask.indexData[pixel] === targetIndex) isTarget[pixel] = 1;
    }
    const out = ctx.createImageData(MAP_WIDTH, MAP_HEIGHT);
    const data = out.data;
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            const pixel = y * MAP_WIDTH + x;
            if (!isTarget[pixel]) continue;
            const onEdge = withOutline && (
                (x === 0 || !isTarget[pixel - 1]) ||
                (x === MAP_WIDTH - 1 || !isTarget[pixel + 1]) ||
                (y === 0 || !isTarget[pixel - MAP_WIDTH]) ||
                (y === MAP_HEIGHT - 1 || !isTarget[pixel + MAP_WIDTH])
            );
            const offset = pixel * 4;
            data[offset] = rgb[0];
            data[offset + 1] = rgb[1];
            data[offset + 2] = rgb[2];
            data[offset + 3] = onEdge ? 235 : fillAlpha;
        }
    }
    ctx.putImageData(out, 0, 0);
}

const distBetween = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const midOf = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export type WorldMapProps = {
    discoveredRegions: readonly RegionId[];
    selectedRegion: RegionId | null;
    onRegionSelect?: (regionId: RegionId | null) => void;
    onRegionEnter?: (regionId: RegionId | null) => void;
    onRegionLeave?: (regionId: RegionId | null) => void;
    onMapPlaceClick?: (placeId: string) => void;
    selectedPlaceId?: string | null;
    currentLocationId?: string | null;
    reachablePlaceIds?: Set<string> | null;
    hiddenPlaceIds?: Set<string> | null;
    missionPlaceIds?: ReadonlySet<string> | null;
    onRevealAllRegions?: () => void;
    onOpenMarbleBags?: () => void;
    undiscovered?: 'ignore' | 'select';
    routePlaceIds?: readonly string[] | null;
    /** Optional explicit polyline (e.g. origin -> road waypoints -> destination). */
    routePoints?: readonly Point[] | null;
    routeProgress?: number;
    travelPointer?: { x: number; y: number } | null;
    locked?: boolean;
};

/**
 * Interactive pixel-art world map with two zoom bands (regions & details),
 * fog-of-war reveal, drag/pinch/wheel camera, place markers, and route overlay.
 */
export function WorldMap({
    discoveredRegions,
    selectedRegion,
    onRegionSelect,
    onRegionEnter,
    onRegionLeave,
    onMapPlaceClick,
    selectedPlaceId = null,
    currentLocationId = null,
    reachablePlaceIds = null,
    hiddenPlaceIds = null,
    missionPlaceIds = null,
    onRevealAllRegions,
    onOpenMarbleBags,
    undiscovered = 'ignore',
    routePlaceIds = null,
    routePoints: explicitRoutePoints = null,
    routeProgress = 0,
    travelPointer = null,
    locked = false,
}: WorldMapProps) {
    const [mask, setMask] = useState<MaskData | null>(null);
    const [maskError, setMaskError] = useState<string | null>(null);
    const [maskAttempt, setMaskAttempt] = useState(0);
    const [camera, setCamera] = useState<Camera>(() => initialCameraFor(currentLocationId));
    const [viewportSize, setViewportSize] = useState({ w: 0, h: 0 });
    const [revealVersion, setRevealVersion] = useState(0);

    const [devOpen, setDevOpen] = useState(false);
    const [showMapa, setShowMapa] = useState(true);
    const [showMask, setShowMask] = useState(false);
    const [showSelection, setShowSelection] = useState(true);
    const [cursor, setCursor] = useState<{ x: number; y: number; region: RegionId | null } | null>(null);
    const [copied, setCopied] = useState(false);
    const [hoverTarget, setHoverTarget] = useState<RegionId | null>(null);
    const [hoveredPlace, setHoveredPlace] = useState<string | null>(null);

    const viewportRef = useRef<HTMLDivElement | null>(null);
    const revealRef = useRef<HTMLCanvasElement | null>(null);
    const revealedRef = useRef<Partial<Record<Band, HTMLCanvasElement>>>({});
    const selectionRef = useRef<HTMLCanvasElement | null>(null);
    const hoverCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const hoverRef = useRef<RegionId | null>(null);
    const hoverFramesRef = useRef<TintFrame[]>([]);
    const cameraRef = useRef(camera);
    cameraRef.current = camera;
    const pointersRef = useRef(new Map<number, Point>());
    const gestureRef = useRef<Gesture | null>(null);
    const wheelAccRef = useRef(0);
    const lockedRef = useRef(locked);
    lockedRef.current = locked;

    // Follow the moving caravan pointer during an active travel mission.
    useEffect(() => {
        if (!travelPointer) return;
        setCamera({
            x: travelPointer.x,
            y: travelPointer.y,
            zoom: MAP_DEFAULT_ZOOM,
        });
    }, [travelPointer]);

    const discoveredRegionSet = useMemo(() => new Set<string>(discoveredRegions), [discoveredRegions]);

    // Convert viewport client coordinates into CSS logical viewport pixels,
    // compensating for any ancestor `transform: scale(...)` on the 320x640 canvas.
    const viewportPoint = (clientX: number, clientY: number): Point | null => {
        const viewport = viewportRef.current;
        if (!viewport) return null;
        const rect = viewport.getBoundingClientRect();
        const scaleX = viewport.clientWidth > 0 ? rect.width / viewport.clientWidth : 1;
        const scaleY = viewport.clientHeight > 0 ? rect.height / viewport.clientHeight : 1;
        return {
            x: (clientX - rect.left) / scaleX,
            y: (clientY - rect.top) / scaleY,
        };
    };

    const rawLogical = (clientX: number, clientY: number): Point | null => {
        const point = viewportPoint(clientX, clientY);
        const viewport = viewportRef.current;
        if (!point || !viewport) return null;
        const current = cameraRef.current;
        const tx = viewport.clientWidth / 2 - current.x * current.zoom;
        const ty = viewport.clientHeight / 2 - current.y * current.zoom;
        return {
            x: (point.x - tx) / current.zoom,
            y: (point.y - ty) / current.zoom,
        };
    };

    const zoomAt = (clientX: number, clientY: number, direction: number) => {
        const point = viewportPoint(clientX, clientY);
        const viewport = viewportRef.current;
        if (!point || !viewport) return;
        const current = cameraRef.current;
        const zoom = steppedZoom(current.zoom, direction);
        if (zoom === current.zoom) return;
        const w = viewport.clientWidth;
        const h = viewport.clientHeight;
        const tx = w / 2 - current.x * current.zoom;
        const ty = h / 2 - current.y * current.zoom;
        const lx = (point.x - tx) / current.zoom;
        const ly = (point.y - ty) / current.zoom;
        setCamera({
            x: (w / 2 - (point.x - lx * zoom)) / zoom,
            y: (h / 2 - (point.y - ly * zoom)) / zoom,
            zoom,
        });
    };

    // Load or reuse the cached mask once.
    useEffect(() => {
        let alive = true;
        setMaskError(null);
        cachedMask().then((data) => {
            if (alive) setMask(data);
        }).catch((error: unknown) => {
            if (!alive) return;
            setMask(null);
            setMaskError(error instanceof Error ? error.message : 'Could not load the map mask.');
        });
        return () => {
            alive = false;
        };
    }, [maskAttempt]);

    // Track logical viewport dimensions.
    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;
        const update = () => setViewportSize({ w: viewport.clientWidth, h: viewport.clientHeight });
        update();
        const observer = new ResizeObserver(update);
        observer.observe(viewport);
        return () => observer.disconnect();
    }, []);

    // Wheel zoom anchored at the cursor.
    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;
        const onWheel = (event: WheelEvent) => {
            event.preventDefault();
            if (lockedRef.current) return;
            const accumulated = wheelAccRef.current + event.deltaY;
            const steps = Math.trunc(accumulated / MAP_WHEEL_STEP);
            if (steps === 0) {
                wheelAccRef.current = accumulated;
                return;
            }
            wheelAccRef.current = accumulated - steps * MAP_WHEEL_STEP;
            const direction = steps > 0 ? -1 : 1;
            for (let index = 0; index < Math.abs(steps); index++) {
                zoomAt(event.clientX, event.clientY, direction);
            }
        };
        viewport.addEventListener('wheel', onWheel, { passive: false });
        return () => viewport.removeEventListener('wheel', onWheel);
        // zoomAt reads only refs; mount once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [band, setBand] = useState<Band>(() => nextBand('regions', MAP_DEFAULT_ZOOM));
    const [fade, setFade] = useState<{ from: Band; to: Band; start: number } | null>(null);
    const prevBandRef = useRef<Band>(band);

    useEffect(() => {
        setBand((current) => nextBand(current, camera.zoom));
    }, [camera.zoom]);

    useEffect(() => {
        if (prevBandRef.current === band) return;
        const from = prevBandRef.current;
        prevBandRef.current = band;
        setFade({ from, to: band, start: performance.now() });
    }, [band]);

    const effectiveRegion = selectedRegion && discoveredRegionSet.has(selectedRegion) ? selectedRegion : null;
    const hasClouds = useMemo(() => REGIONS.some((region) => Boolean(region.cloud)), []);

    // Build pre-clipped revealed canvases per band.
    useEffect(() => {
        if (!mask || !showMapa) return;
        const build = (targetBand: Band): Promise<HTMLCanvasElement> => {
            if (targetBand === 'regions') return buildRegionsBand(discoveredRegionSet);
            return cachedReveal(mapaSrc).then((artCanvas) => (
                hasClouds ?
                    artCanvas :
                    clipReveal(artCanvas, mask.indexData, mask.regionIds, discoveredRegionSet)
            ));
        };
        let alive = true;
        const bands: Band[] = ['regions', 'details'];
        let pending = bands.length;
        const built: Partial<Record<Band, HTMLCanvasElement>> = {};
        const settle = (targetBand: Band, artCanvas?: HTMLCanvasElement) => {
            if (!alive) return;
            if (artCanvas) built[targetBand] = artCanvas;
            pending -= 1;
            if (pending === 0) {
                revealedRef.current = built;
                setRevealVersion((version) => version + 1);
            }
        };
        for (const targetBand of bands) {
            build(targetBand)
                .then((artCanvas) => settle(targetBand, artCanvas))
                .catch((error) => {
                    console.error(`Failed to build map band ${targetBand}:`, error);
                    settle(targetBand);
                });
        }
        return () => {
            alive = false;
        };
    }, [mask, discoveredRegionSet, showMapa, hasClouds]);

    useEffect(() => {
        if (fade) return;
        if (showMapa) drawReveal(revealRef.current, revealedRef.current, band, band, 0);
    }, [revealVersion, band, fade, showMapa]);

    useEffect(() => {
        if (!fade || !showMapa) return;
        let raf = 0;
        const step = (now: number) => {
            const progress = Math.min(1, (now - fade.start) / BAND_FADE_MS);
            drawReveal(revealRef.current, revealedRef.current, fade.from, fade.to, progress);
            if (progress < 1) {
                raf = requestAnimationFrame(step);
            } else {
                setFade(null);
            }
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [fade, showMapa]);

    // Selection tint overlay.
    useEffect(() => {
        const canvas = selectionRef.current;
        if (!canvas || !mask || !showSelection) return;
        const ctx = context2d(canvas);
        ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
        let alive = true;
        const work: Array<Promise<void>> = [];

        if (band === 'regions' && effectiveRegion) {
            const region = REGION_BY_ID[effectiveRegion];
            if (region) {
                const targets: TintTarget[] = [];
                if (region.cloud) {
                    targets.push({ src: region.cloud.src, x: region.cloud.x, y: region.cloud.y, center: false });
                } else if (region.image) {
                    targets.push({ src: region.image.src, x: region.position.x, y: region.position.y, center: true });
                }
                if (targets.length > 0) {
                    work.push(
                        Promise.all(targets.map((target) => buildTintFrame(target, SELECT_RGB, 70)))
                            .then((frames) => {
                                if (!alive) return;
                                drawFrames(ctx, frames.flatMap((frame) => (frame ? [frame] : [])), 1);
                            }),
                    );
                } else {
                    drawRegionOverlay(ctx, mask, effectiveRegion, SELECT_RGB, 70, true);
                }
            }
        }

        const selectedEntry = selectedPlaceId ? MAP_PLACE_BY_ID[selectedPlaceId] : undefined;
        if (selectedEntry?.image) {
            work.push(
                buildTintFrame(
                    { src: selectedEntry.image, x: selectedEntry.x, y: selectedEntry.y, center: true },
                    PLACE_SELECT_RGB,
                    100,
                ).then((frame) => {
                    if (alive && frame) drawFrames(ctx, [frame], 1);
                }),
            );
        } else if (selectedEntry?.marker) {
            const half = MARKER_SPRITE.size / 2;
            ctx.fillStyle = `rgba(${PLACE_SELECT_RGB[0]}, ${PLACE_SELECT_RGB[1]}, ${PLACE_SELECT_RGB[2]}, 0.45)`;
            ctx.fillRect(
                selectedEntry.marker.x - half,
                selectedEntry.marker.y - half,
                MARKER_SPRITE.size,
                MARKER_SPRITE.size,
            );
        }

        work.reduce((chain, task) => chain.then(() => task), Promise.resolve())
            .catch((error) => console.error('Failed to render map tints:', error));
        return () => {
            alive = false;
        };
    }, [mask, effectiveRegion, band, showSelection, selectedPlaceId]);

    // Hover tint crossfade in regions band.
    useEffect(() => {
        const canvas = hoverCanvasRef.current;
        if (!canvas || !mask) return;
        const ctx = context2d(canvas);
        const targets: TintTarget[] = [];
        if (band === 'regions' && hoverTarget) {
            const region = REGION_BY_ID[hoverTarget];
            if (region) {
                if (region.cloud) {
                    targets.push({ src: region.cloud.src, x: region.cloud.x, y: region.cloud.y, center: false });
                } else if (region.image) {
                    targets.push({ src: region.image.src, x: region.position.x, y: region.position.y, center: true });
                }
            }
        }
        let alive = true;
        let raf = 0;
        const previous = hoverFramesRef.current;
        Promise.all(targets.map((target) => buildTintFrame(target, HOVER_RGB, 70)))
            .then((built) => {
                if (!alive) return;
                const next = built.flatMap((frame) => (frame ? [frame] : []));
                const start = performance.now();
                const step = (now: number) => {
                    const progress = Math.min(1, (now - start) / HOVER_FADE_MS);
                    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
                    if (progress < 1) drawFrames(ctx, previous, 1 - progress);
                    if (progress > 0) drawFrames(ctx, next, progress);
                    if (progress < 1) {
                        raf = requestAnimationFrame(step);
                    } else {
                        hoverFramesRef.current = next;
                    }
                };
                raf = requestAnimationFrame(step);
            })
            .catch(() => { });
        return () => {
            alive = false;
            cancelAnimationFrame(raf);
        };
    }, [mask, hoverTarget, band]);

    // Fit camera on selected region.
    useEffect(() => {
        if (!effectiveRegion) return;
        const region = REGION_BY_ID[effectiveRegion];
        if (!region?.image) return;
        const viewport = viewportRef.current;
        if (!viewport || viewport.clientWidth === 0) return;
        let alive = true;
        cachedMapImage(region.image.src).then((image) => {
            if (!alive) return;
            const current = viewportRef.current;
            if (!current) return;
            const fit = Math.min(
                current.clientWidth / image.naturalWidth,
                current.clientHeight / image.naturalHeight,
            ) * REGION_FIT_MARGIN;
            setCamera({ x: region.position.x, y: region.position.y, zoom: clampZoom(fit) });
        }).catch(() => { });
        return () => {
            alive = false;
        };
    }, [effectiveRegion]);

    useEffect(() => {
        hoverRef.current = null;
        setHoverTarget(null);
    }, [band]);

    const regionUnder = (clientX: number, clientY: number): RegionId | null => {
        if (!mask) return null;
        const logical = rawLogical(clientX, clientY);
        if (!logical) return null;
        return regionAt(mask, logical.x, logical.y);
    };

    const mapPlaceAt = (clientX: number, clientY: number): MapPlace | null => {
        const logical = rawLogical(clientX, clientY);
        if (!logical) return null;
        for (const place of MAP_PLACES) {
            if (place.regionId && !discoveredRegionSet.has(place.regionId)) continue;
            if (hiddenPlaceIds && hiddenPlaceIds.has(place.placeId)) continue;
            if (place.image) {
                const size = locationSizes.get(place.image);
                if (size) {
                    const halfW = Math.floor(size.w / 2);
                    const halfH = Math.floor(size.h / 2);
                    if (
                        logical.x >= place.x - halfW &&
                        logical.x <= place.x + (size.w - halfW) &&
                        logical.y >= place.y - halfH &&
                        logical.y <= place.y + (size.h - halfH)
                    ) {
                        return place;
                    }
                }
            }
            if (place.marker) {
                const half = MARKER_SPRITE.size / 2;
                if (
                    logical.x >= place.marker.x - half &&
                    logical.x <= place.marker.x + half &&
                    logical.y >= place.marker.y - half &&
                    logical.y <= place.marker.y + half
                ) {
                    return place;
                }
            }
        }
        return null;
    };

    const updateHover = (clientX: number, clientY: number) => {
        const hovered = mapPlaceAt(clientX, clientY);
        const hoverable = hovered !== null &&
            (!reachablePlaceIds || reachablePlaceIds.has(hovered.placeId));
        setHoveredPlace(hoverable ? hovered.placeId : null);
        if (band === 'details') {
            const previous = hoverRef.current;
            hoverRef.current = null;
            if (previous !== null) onRegionLeave?.(previous);
            setHoverTarget(null);
            return;
        }
        const id = regionUnder(clientX, clientY);
        if (id === hoverRef.current) return;
        if (hoverRef.current !== null) onRegionLeave?.(hoverRef.current);
        hoverRef.current = id;
        if (id !== null) onRegionEnter?.(id);
        setHoverTarget(id !== null && discoveredRegionSet.has(id) ? id : null);
    };

    const updateCursor = (clientX: number, clientY: number) => {
        if (!devOpen) return;
        const logical = rawLogical(clientX, clientY);
        if (!logical) return;
        setCursor({
            x: Math.round(logical.x),
            y: Math.round(logical.y),
            region: mask ? regionAt(mask, logical.x, logical.y) : null,
        });
    };

    const selectAt = (clientX: number, clientY: number) => {
        if (band === 'details') return;
        const id = regionUnder(clientX, clientY);
        if (!id) return;
        const region = REGION_BY_ID[id];
        if (region && region.selectable === false) return;
        if (!discoveredRegionSet.has(id) && undiscovered !== 'select') return;
        onRegionSelect?.(id);
    };

    const startPan = (pointerId: number, point: Point) => {
        gestureRef.current = {
            type: 'pan',
            pointerId,
            start: point,
            camX: cameraRef.current.x,
            camY: cameraRef.current.y,
            moved: false,
        };
    };

    const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (locked) return;
        const point = viewportPoint(event.clientX, event.clientY);
        if (!point) return;
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
            // Pointer capture unsupported; moves still arrive.
        }
        pointersRef.current.set(event.pointerId, point);
        const pointers = pointersRef.current;
        if (pointers.size === 1) {
            startPan(event.pointerId, point);
        } else if (pointers.size === 2) {
            const [a, b] = Array.from(pointers.values());
            const viewport = viewportRef.current;
            const w = viewport ? viewport.clientWidth : 0;
            const h = viewport ? viewport.clientHeight : 0;
            const current = cameraRef.current;
            gestureRef.current = {
                type: 'pinch',
                startDist: distBetween(a, b) || 1,
                startZoom: current.zoom,
                startMid: midOf(a, b),
                startT: { x: w / 2 - current.x * current.zoom, y: h / 2 - current.y * current.zoom },
                startW: w,
                startH: h,
            };
        }
    };

    const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        updateCursor(event.clientX, event.clientY);
        if (locked) return;
        if (event.pointerType === 'mouse' && event.buttons === 0 && pointersRef.current.size === 0) {
            updateHover(event.clientX, event.clientY);
            return;
        }
        const point = viewportPoint(event.clientX, event.clientY);
        if (!point) return;
        const pointers = pointersRef.current;
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId, point);

        const gesture = gestureRef.current;
        if (!gesture) return;

        if (gesture.type === 'pan') {
            const dx = point.x - gesture.start.x;
            const dy = point.y - gesture.start.y;
            if (!gesture.moved && Math.abs(dx) + Math.abs(dy) > MAP_DRAG_THRESHOLD) {
                gesture.moved = true;
            }
            if (gesture.moved) {
                const zoom = cameraRef.current.zoom;
                setCamera((current) => ({
                    ...current,
                    x: gesture.camX - dx / zoom,
                    y: gesture.camY - dy / zoom,
                }));
            }
            return;
        }

        const [a, b] = Array.from(pointers.values());
        const dist = distBetween(a, b);
        const mid = midOf(a, b);
        const zoom = clampZoom(gesture.startZoom * (dist / gesture.startDist));
        const lx = (gesture.startMid.x - gesture.startT.x) / gesture.startZoom;
        const ly = (gesture.startMid.y - gesture.startT.y) / gesture.startZoom;
        const tx = mid.x - lx * zoom;
        const ty = mid.y - ly * zoom;
        setCamera({
            x: (gesture.startW / 2 - tx) / zoom,
            y: (gesture.startH / 2 - ty) / zoom,
            zoom,
        });
    };

    const handleUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        const pointers = pointersRef.current;
        pointers.delete(event.pointerId);
        const gesture = gestureRef.current;
        if (!gesture) return;

        if (gesture.type === 'pan' && gesture.pointerId === event.pointerId) {
            if (!gesture.moved) {
                const place = mapPlaceAt(event.clientX, event.clientY);
                if (place) {
                    onMapPlaceClick?.(place.placeId);
                    return;
                }
                selectAt(event.clientX, event.clientY);
            }
            if (pointers.size === 1) {
                const [pointerId, point] = Array.from(pointers.entries())[0];
                startPan(pointerId, point);
                return;
            }
            gestureRef.current = null;
            return;
        }

        if (gesture.type === 'pinch') {
            if (pointers.size === 1) {
                const [pointerId, point] = Array.from(pointers.entries())[0];
                startPan(pointerId, point);
                return;
            }
            if (pointers.size === 0) {
                gestureRef.current = null;
                setCamera((current) => ({
                    ...current,
                    zoom: snapZoom(current.zoom),
                }));
            }
        }
    };

    const handleLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
        pointersRef.current.delete(event.pointerId);
        if (pointersRef.current.size === 0) {
            gestureRef.current = null;
            if (hoverRef.current !== null) {
                onRegionLeave?.(hoverRef.current);
                hoverRef.current = null;
            }
            setHoverTarget(null);
            setHoveredPlace(null);
        }
    };

    const copyCoords = () => {
        if (!cursor) return;
        const text = `${cursor.x}, ${cursor.y}`;
        navigator.clipboard.writeText(text).then(
            () => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), COPY_COORDS_FEEDBACK_MS);
            },
            () => setCopied(false),
        );
    };

    const routePoints = explicitRoutePoints && explicitRoutePoints.length > 1 ?
        explicitRoutePoints :
        (routePlaceIds ?? [])
            .map((placeId) => MAP_PLACE_BY_ID[placeId])
            .filter((entry): entry is MapPlace => Boolean(entry))
            .map((entry) => ({ x: entry.marker?.x ?? entry.x, y: entry.marker?.y ?? entry.y }));

    const tx = viewportSize.w / 2 - camera.x * camera.zoom;
    const ty = viewportSize.h / 2 - camera.y * camera.zoom;
    const worldStyle = { transform: `translate(${tx}px, ${ty}px) scale(${camera.zoom})` };

    const devToggles: Array<{ label: string; value: boolean; onToggle: () => void }> = [
        { label: 'mapa', value: showMapa, onToggle: () => setShowMapa((v) => !v) },
        { label: 'mask', value: showMask, onToggle: () => setShowMask((v) => !v) },
        { label: 'select', value: showSelection, onToggle: () => setShowSelection((v) => !v) },
    ];

    const currentRegion = (() => {
        const place = currentLocationId ? MAP_PLACE_BY_ID[currentLocationId] : undefined;
        return place?.regionId ? REGION_BY_ID[place.regionId] : undefined;
    })();

    const missionRegionIds = useMemo(() => {
        const ids = new Set<RegionId>();
        if (!missionPlaceIds || missionPlaceIds.size === 0) return ids;
        for (const place of MAP_PLACES) {
            if (!place.regionId || !discoveredRegionSet.has(place.regionId)) continue;
            if (hiddenPlaceIds && hiddenPlaceIds.has(place.placeId)) continue;
            if (missionPlaceIds.has(place.placeId)) {
                ids.add(place.regionId);
            }
        }
        return ids;
    }, [missionPlaceIds, discoveredRegionSet, hiddenPlaceIds]);

    return (
        <div className="worldmap">
            <div
                className={`worldmap-viewport${locked ? ' worldmap-viewport--locked' : ''}`}
                ref={viewportRef}
                onPointerDown={handleDown}
                onPointerMove={handleMove}
                onPointerUp={handleUp}
                onPointerCancel={handleUp}
                onPointerLeave={handleLeave}
            >
                {maskError ? (
                    <div role="alert" className="worldmap-error">
                        <Typography variant="caption" color="danger">{maskError}</Typography>
                        <Button
                            label="Retry"
                            height="sm"
                            onClick={() => {
                                clearMaskCache();
                                setMaskAttempt((value) => value + 1);
                            }}
                        />
                    </div>
                ) : null}

                <div className="worldmap-world" style={worldStyle}>
                    {routePoints.length > 1 ? (
                        <svg width={MAP_WIDTH} height={MAP_HEIGHT} className="worldmap-route-svg">
                            {routePoints.slice(0, -1).map((from, index) => {
                                const to = routePoints[index + 1];
                                const segCount = routePoints.length - 1;
                                const segStart = index / segCount;
                                const segEnd = (index + 1) / segCount;
                                const clamped = Math.max(0, Math.min(1, routeProgress));
                                const localProgress = Math.max(
                                    0,
                                    Math.min(1, (clamped - segStart) / (segEnd - segStart)),
                                );
                                const doneX = from.x + (to.x - from.x) * localProgress;
                                const doneY = from.y + (to.y - from.y) * localProgress;
                                return (
                                    <g key={`${from.x}_${from.y}_${index}`}>
                                        <line
                                            x1={from.x}
                                            y1={from.y}
                                            x2={to.x}
                                            y2={to.y}
                                            stroke="var(--map-route-pending)"
                                            strokeWidth={ROUTE_LINE_WIDTH}
                                            strokeDasharray={ROUTE_LINE_DASH}
                                            opacity={0.28}
                                        />
                                        {localProgress > 0 ? (
                                            <line
                                                x1={from.x}
                                                y1={from.y}
                                                x2={doneX}
                                                y2={doneY}
                                                stroke="var(--map-route-done)"
                                                strokeWidth={ROUTE_LINE_WIDTH}
                                                opacity={0.35}
                                            />
                                        ) : null}
                                    </g>
                                );
                            })}
                        </svg>
                    ) : null}

                    <img
                        className="worldmap-layer worldmap-layer--nubes"
                        src={aguaNubesSrc}
                        alt="Water with clouds"
                    />

                    {showMapa ? (
                        <canvas
                            ref={revealRef}
                            className="worldmap-layer worldmap-layer--reveal"
                            width={MAP_WIDTH}
                            height={MAP_HEIGHT}
                        />
                    ) : null}

                    {hasClouds ? (
                        REGIONS.flatMap((region) => {
                            if (!region.cloud || discoveredRegionSet.has(region.id)) return [];
                            return [(
                                <img
                                    key={region.id}
                                    className="worldmap-layer worldmap-cloud"
                                    src={region.cloud.src}
                                    alt=""
                                    style={{ left: region.cloud.x, top: region.cloud.y }}
                                />
                            )];
                        })
                    ) : null}

                    {MAP_PLACES.flatMap((place) => {
                        if (place.regionId && !discoveredRegionSet.has(place.regionId)) return [];
                        if (hiddenPlaceIds && hiddenPlaceIds.has(place.placeId)) return [];
                        const nodes: ReactNode[] = [];
                        if (place.image && band === 'details') {
                            nodes.push(
                                <PlaceImage
                                    key={`${place.placeId}-image`}
                                    place={place}
                                    hovered={hoveredPlace === place.placeId}
                                />,
                            );
                        }
                        if (place.marker && band === 'details') {
                            const reachable = !reachablePlaceIds || reachablePlaceIds.has(place.placeId);
                            nodes.push(
                                <div
                                    key={`${place.placeId}-marker`}
                                    className="worldmap-point"
                                    style={{
                                        left: place.marker.x - MARKER_SPRITE.size / 2,
                                        top: place.marker.y - MARKER_SPRITE.size / 2,
                                        backgroundImage: `url(${MARKER_SPRITE.src})`,
                                        backgroundPosition: reachable ?
                                            '0 0' :
                                            `-${MARKER_SPRITE.unreachableX}px 0`,
                                    }}
                                />,
                            );
                        }
                        return nodes;
                    })}

                    {band === 'details' && travelPointer ? (
                        <IndicatorMarker x={travelPointer.x} y={travelPointer.y} />
                    ) : band === 'details' ? MAP_PLACES.flatMap((place) => {
                        if (currentLocationId === null || place.placeId !== currentLocationId) return [];
                        const anchor = place.marker ?? { x: place.x, y: place.y };
                        return [<IndicatorMarker key={place.placeId} x={anchor.x} y={anchor.y} />];
                    }) : null}

                    {band === 'details' && missionPlaceIds && missionPlaceIds.size > 0 ? MAP_PLACES.flatMap((place) => {
                        if (place.regionId && !discoveredRegionSet.has(place.regionId)) return [];
                        if (hiddenPlaceIds && hiddenPlaceIds.has(place.placeId)) return [];
                        if (!missionPlaceIds.has(place.placeId)) return [];
                        const anchor = place.marker ?? { x: place.x, y: place.y };
                        return [(
                            <MissionMarker
                                key={`mission-${place.placeId}`}
                                x={anchor.x}
                                y={anchor.y}
                                offset={place.placeId === currentLocationId}
                            />
                        )];
                    }) : null}

                    {band === 'regions' && currentRegion ? (
                        <IndicatorMarker x={currentRegion.position.x} y={currentRegion.position.y} />
                    ) : null}

                    {band === 'regions' && missionRegionIds.size > 0 ? Array.from(missionRegionIds).map((regionId) => {
                        const region = REGION_BY_ID[regionId];
                        if (!region) return null;
                        return (
                            <MissionMarker
                                key={`mission-region-${regionId}`}
                                x={region.position.x}
                                y={region.position.y}
                                offset={currentRegion?.id === regionId}
                            />
                        );
                    }) : null}

                    {showSelection ? (
                        <canvas
                            ref={selectionRef}
                            className="worldmap-layer worldmap-layer--selection"
                            width={MAP_WIDTH}
                            height={MAP_HEIGHT}
                        />
                    ) : null}

                    <canvas
                        ref={hoverCanvasRef}
                        className="worldmap-layer worldmap-layer--hover"
                        width={MAP_WIDTH}
                        height={MAP_HEIGHT}
                    />

                    {showMask ? (
                        <img
                            className="worldmap-layer worldmap-layer--mask"
                            src={regionMaskSrc}
                            alt="Region mask"
                        />
                    ) : null}
                </div>

                {import.meta.env.DEV && !locked ? (
                    <>
                        <div className="worldmap-dev-button" onPointerDown={(event) => event.stopPropagation()}>
                            <Button
                                label="Map debug"
                                iconOnly
                                height="sm"
                                iconNode={<Icon source={{ symbol: 'explore', color: 'var(--accent)' }} size="s" />}
                                selected={devOpen}
                                onClick={() => setDevOpen((v) => !v)}
                            />
                        </div>
                        {devOpen ? (
                            <div className="worldmap-dev-panel" onPointerDown={(event) => event.stopPropagation()}>
                                <Typography variant="value" color="accent">
                                    {cursor ? `${cursor.x}, ${cursor.y}` : '—, —'}
                                </Typography>
                                <Typography variant="caption" color="muted">
                                    {cursor ? (cursor.region ?? '—') : '—'}
                                </Typography>
                                <Button
                                    label={copied ? 'Copied' : 'Copy coords'}
                                    height="sm"
                                    onClick={copyCoords}
                                />
                                {onRevealAllRegions ? (
                                    <Button
                                        label="Reveal regions"
                                        height="sm"
                                        onClick={onRevealAllRegions}
                                    />
                                ) : null}
                                {onOpenMarbleBags ? (
                                    <Button
                                        label="Marble bags"
                                        height="sm"
                                        onClick={onOpenMarbleBags}
                                    />
                                ) : null}
                                <div className="worldmap-dev-toggles">
                                    {devToggles.map((toggle) => (
                                        <Button
                                            key={toggle.label}
                                            label={`${toggle.label}: ${toggle.value ? 'on' : 'off'}`}
                                            height="sm"
                                            selected={toggle.value}
                                            onClick={toggle.onToggle}
                                        />
                                    ))}
                                </div>
                            </div>
                        ) : null}
                    </>
                ) : null}
            </div>
        </div>
    );
}
