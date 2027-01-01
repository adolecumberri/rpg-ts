// ─── Ids ────────────────────────────────────────────────────────────────────
// Plain strings for now. When one of them changes (branded, numeric, ...),
// change its alias and its codec below; nothing else in this file needs to.

import { isShopId } from '@core';
import type { FightId, ShopId, StandardMissionId } from '@core';
import { isPlaceId } from '../utils/places';
import type { PlaceId } from '../utils/places';

export type { PlaceId, ShopId };
export type CombatId = FightId | (string & {});
export type CharacterId = string;
export type MissionId = StandardMissionId | (string & {});
export type DialogId = string;

/** Converts an id between its (decoded) URL segment and its typed form. */
interface IdCodec<T> {
    /** Returns undefined when the segment is not a valid id; the URL is then unknown. */
    parse(segment: string): T | undefined;
    format(id: T): string;
}

const nonEmptyCodec: IdCodec<string> = {
    parse: (segment) => (segment.trim().length > 0 ? segment : undefined),
    format: (id) => id,
};

const placeIdCodec: IdCodec<PlaceId> = {
    parse: (segment) => isPlaceId(segment) ? segment : undefined,
    format: (id) => id,
};
const shopIdCodec: IdCodec<ShopId> = {
    parse: (segment) => (isShopId(segment) ? segment : undefined),
    format: (id) => id,
};
const combatIdCodec: IdCodec<CombatId> = nonEmptyCodec;
const characterIdCodec: IdCodec<CharacterId> = nonEmptyCodec;
const missionIdCodec: IdCodec<MissionId> = nonEmptyCodec;
const dialogIdCodec: IdCodec<DialogId> = nonEmptyCodec;

// ─── Routes ─────────────────────────────────────────────────────────────────

export type DialogOverlay = {
    dialogId: DialogId;
};

type NoParams = Record<never, never>;

/** The params each route carries. This is the one place a route's shape is defined. */
type RouteParams = {
    home: NoParams;
    map: NoParams;
    settings: NoParams;
    inventory: NoParams;
    world: { placeId: PlaceId };
    placeMissions: { placeId: PlaceId };
    placeMission: { placeId: PlaceId; missionId: MissionId };
    shop: { placeId: PlaceId; shopId: ShopId };
    combat: { combatId: CombatId };
    team: NoParams;
    character: { characterId: CharacterId };
    jobs: { characterId: CharacterId };
    skills: { characterId: CharacterId };
    missions: NoParams;
    mission: { missionId: MissionId };
    ui: NoParams;
    dev: NoParams;
    devBags: NoParams;
    devBattleground: NoParams;
    devDialog: NoParams;
    devEffort: NoParams;
};

export type RouteName = keyof RouteParams;

/** Routes that never carry a dialog overlay. */
const PLAIN_ROUTE_NAMES = [
    'home',
    'map',
    'settings',
    'ui',
    'dev',
    'devBags',
    'devBattleground',
    'devDialog',
    'devEffort',
] as const;
export type PlainRouteName = (typeof PLAIN_ROUTE_NAMES)[number];

/** Routes a dialog can attach to. */
export type DialogRouteName = Exclude<RouteName, PlainRouteName>;

/** The route with the given name, e.g. `RouteOf<'shop'>`. Distributes over unions. */
export type RouteOf<N extends RouteName> = N extends RouteName ? { name: N } & RouteParams[N] : never;

export type PlainRoute = RouteOf<PlainRouteName>;
export type ScreenRoute = RouteOf<DialogRouteName> & { dialog?: DialogOverlay };

export type AppRoute = PlainRoute | ScreenRoute;

/** A route without its dialog overlay. */
type BaseRoute = RouteOf<RouteName>;

function isPlain(route: BaseRoute): route is PlainRoute {
    return (PLAIN_ROUTE_NAMES as readonly string[]).includes(route.name);
}

// ─── URL layout ─────────────────────────────────────────────────────────────

const DIALOG = 'dialog';

/** A `:param` segment. Its key and codec must match the route's params. */
type Param<P> = { [K in keyof P & string]: { key: K; codec: IdCodec<P[K]> } }[keyof P & string];
type Segment<P> = string | Param<P>;

function param<K extends string, T>(key: K, codec: IdCodec<T>): { key: K; codec: IdCodec<T> } {
    return { key, codec };
}

/** The URL of every route, as segments. Parsing and formatting both read this table. */
const PAGES: { [N in RouteName]: readonly Segment<RouteParams[N]>[] } = {
    home: [],
    map: ['map'],
    settings: ['settings'],
    inventory: ['inventory'],
    world: ['world', param('placeId', placeIdCodec)],
    placeMissions: ['world', param('placeId', placeIdCodec), 'missions'],
    placeMission: ['world', param('placeId', placeIdCodec), 'missions', param('missionId', missionIdCodec)],
    shop: ['world', param('placeId', placeIdCodec), 'shop', param('shopId', shopIdCodec)],
    combat: ['combat', param('combatId', combatIdCodec)],
    team: ['team'],
    character: ['team', param('characterId', characterIdCodec)],
    jobs: ['team', param('characterId', characterIdCodec), 'jobs'],
    skills: ['team', param('characterId', characterIdCodec), 'skills'],
    missions: ['missions'],
    mission: ['missions', param('missionId', missionIdCodec)],
    ui: ['ui'],
    dev: ['dev'],
    devBags: ['dev', 'bags'],
    devBattleground: ['dev', 'battleground'],
    devDialog: ['dev', 'dialog'],
    devEffort: ['dev', 'effort'],
};

const ROUTE_NAMES = Object.keys(PAGES) as RouteName[];

/** Untyped view of a segment, for the generic walk over PAGES. */
type LooseSegment = string | { key: string; codec: IdCodec<unknown> };

// ─── Parsing ────────────────────────────────────────────────────────────────

/** Splits a path into segments and decodes each one, so codecs only ever see decoded text. */
function segments(path: string): string[] {
    return path
        .split('/')
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment));
}

function matchPage(name: RouteName, parts: readonly string[]): BaseRoute | undefined {
    const pattern: readonly LooseSegment[] = PAGES[name];
    if (pattern.length !== parts.length) return undefined;

    const params: Record<string, unknown> = {};
    for (const [i, segment] of pattern.entries()) {
        const part = parts[i];
        if (part === undefined) return undefined;

        if (typeof segment === 'string') {
            if (segment !== part) return undefined;
            continue;
        }

        const value = segment.codec.parse(part);
        if (value === undefined) return undefined;
        params[segment.key] = value;
    }

    return { name, ...params } as BaseRoute;
}

function parseBase(parts: readonly string[]): BaseRoute | undefined {
    for (const name of ROUTE_NAMES) {
        const route = matchPage(name, parts);
        if (route) return route;
    }
    return undefined;
}

function parse(pathname: string): AppRoute | undefined {
    let parts = segments(pathname);
    let dialog: DialogOverlay | undefined;

    // A trailing `/dialog/:dialogId` is an overlay on the parent route.
    const [marker, rawDialogId] = parts.slice(-2);
    if (marker === DIALOG && rawDialogId !== undefined) {
        const dialogId = dialogIdCodec.parse(rawDialogId);
        if (dialogId === undefined) return undefined;
        dialog = { dialogId };
        parts = parts.slice(0, -2);
    }

    const route = parseBase(parts);
    if (!route || !dialog) return route;
    if (isPlain(route)) return undefined;
    return { ...route, dialog };
}

/** Parses a URL path into a route, or undefined when it is unknown. */
export function parseAppRoute(pathname: string): AppRoute | undefined {
    try {
        return parse(pathname);
    } catch (error) {
        if (error instanceof URIError) return undefined; // malformed %-escape in the URL
        throw error;
    }
}

// ─── Formatting ─────────────────────────────────────────────────────────────

function basePath(route: BaseRoute): string {
    const pattern: readonly LooseSegment[] = PAGES[route.name];
    const values: Record<string, unknown> = route;

    const path = pattern.map((segment) =>
        typeof segment === 'string' ? segment : encodeURIComponent(segment.codec.format(values[segment.key])),
    );
    return `/${path.join('/')}`;
}

/** The canonical URL of a route, including its dialog overlay. */
export function appRoutePath(route: AppRoute): string {
    const path = basePath(route);
    if (!('dialog' in route) || !route.dialog) return path;
    return `${path}/${DIALOG}/${encodeURIComponent(dialogIdCodec.format(route.dialog.dialogId))}`;
}
