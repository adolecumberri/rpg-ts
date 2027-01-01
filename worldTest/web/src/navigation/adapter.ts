import type { AppRoute, DialogOverlay } from '../router/routes';
import type { AppState } from '../state/appState';
import { useAppState } from '../state/AppStateContext';

/** The canonical route the current state allows. */
export function routeOf(state: AppState): AppRoute {
    switch (state.screen?.kind) {
    case 'world':
        return { name: 'world', placeId: state.screen.placeId };
    case 'combat':
        return { name: 'combat', combatId: state.screen.combatId };
    case 'travel':
        return { name: 'map' };
    default:
        return { name: 'home' };
    }
}

/** Whether the state allows a route, ignoring its dialog overlay. */
function canAccessBase(state: AppState, route: AppRoute): boolean {
    if (state.screen?.kind === 'travel') {
        if (
            route.name === 'map' ||
            route.name === 'dev' ||
            route.name === 'devBags' ||
            route.name === 'devDialog' ||
            route.name === 'devEffort'
        ) {
            return true;
        }
        if (route.name === 'combat') return state.has.combat(route.combatId);
        return false;
    }
    switch (route.name) {
    case 'home':
    case 'map':
    case 'settings':
    case 'inventory':
    case 'team':
    case 'missions':
    case 'ui':
    case 'dev':
    case 'devBags':
    case 'devBattleground':
    case 'devDialog':
    case 'devEffort':
        return true;
    case 'world':
        return state.has.place(route.placeId);
    case 'placeMissions':
        return state.has.place(route.placeId) &&
            state.has.missionBoard(route.placeId);
    case 'placeMission':
        return state.has.place(route.placeId) &&
            state.has.missionBoard(route.placeId) &&
            state.has.mission(route.missionId);
    case 'shop':
        return state.has.place(route.placeId) &&
                state.has.shop(route.placeId, route.shopId);
    case 'combat':
        return state.has.combat(route.combatId);
    case 'character':
    case 'jobs':
    case 'skills':
        return state.has.character(route.characterId);
    case 'mission':
        return state.has.mission(route.missionId);
    }
}

function overlayOf(route: AppRoute): DialogOverlay | undefined {
    return 'dialog' in route ? route.dialog : undefined;
}

/** Whether the state allows the route, including its dialog overlay. */
export function canAccess(state: AppState, route: AppRoute): boolean {
    if (!canAccessBase(state, route)) return false;
    const dialog = overlayOf(route);
    return !dialog || state.has.dialog(dialog.dialogId);
}

/** The navigation contract for the current app state. */
export function useNavigationAdapter(): {
    canonicalRoute: AppRoute;
    canAccess: (route: AppRoute) => boolean;
    } {
    const state = useAppState();
    return {
        canonicalRoute: routeOf(state),
        canAccess: (route: AppRoute) => canAccess(state, route),
    };
}
