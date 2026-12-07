import type { PlaceAction } from '@core';
import type { ActionIcon } from '../components/actionBar/ActionBar';
import { ACTION_ICONS } from '../assets/actionIcons';
import type { AppRoute } from '../router/routes';

export type WorldGlobalOption = {
    id: string;
    label: string;
    sub: string;
    icon: ActionIcon;
    route: AppRoute;
};

/** Options every place menu shows, on top of its own actions. */
export const WORLD_GLOBAL_OPTIONS: readonly WorldGlobalOption[] = [
    { id: 'map', label: 'Map', sub: 'Region', icon: ACTION_ICONS.map, route: { name: 'map' } },
    { id: 'party', label: 'Party', sub: 'Squad', icon: { symbol: 'groups', color: 'var(--accent)' }, route: { name: 'team' } },
];

/** Content kinds -> ACTION_ICONS keys. */
export const WORLD_ACTION_ICON_BY_KIND: Partial<Record<PlaceAction['kind'], keyof typeof ACTION_ICONS>> = {
    look_around: 'look',
    mission_board: 'missions',
    shop: 'shop',
};

/** Up to this many options render full-width (full/lg); more switch to half/lg. */
export const WORLD_FULL_BAR_MAX = 4;
