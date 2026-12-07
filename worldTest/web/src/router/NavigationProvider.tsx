import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { AppRoute } from './routes';
import { appRoutePath, parseAppRoute } from './routes';
import { ALLOW_DIRECT_ROUTES } from './flags';

export type RouteGuard = (route: AppRoute) => boolean;
export type NavigateOptions = { replace?: boolean };

type NavigationContextValue = {
    /** The route the app state says the user should be on. */
    canonicalRoute: AppRoute;
    /** The route the current URL asks for, when it is a known route. */
    currentRoute: AppRoute | undefined;
    canAccess: RouteGuard;
    /** Navigate by intent. Invalid intents land on the canonical route. */
    navigate: (route: AppRoute, options?: NavigateOptions) => void;
};

const NavigationContext = createContext<NavigationContextValue | null>(null);

type NavigationProviderProps = {
    canonicalRoute?: AppRoute;
    canAccess?: RouteGuard;
    children: ReactNode;
};

export function NavigationProvider({
    canonicalRoute = { name: 'home' },
    canAccess = () => true,
    children,
}: NavigationProviderProps) {
    const navigate = useNavigate();
    const location = useLocation();

    const value = useMemo<NavigationContextValue>(() => ({
        canonicalRoute,
        currentRoute: parseAppRoute(location.pathname),
        canAccess,
        navigate: (route: AppRoute, options?: NavigateOptions) => {
            const target = ALLOW_DIRECT_ROUTES || canAccess(route) ? route : canonicalRoute;
            navigate(appRoutePath(target), options);
        },
    }), [canonicalRoute, canAccess, location.pathname, navigate]);

    return (
        <NavigationContext.Provider value={value}>
            {children}
        </NavigationContext.Provider>
    );
}

export function useNavigation(): NavigationContextValue {
    const value = useContext(NavigationContext);
    if (!value) throw new Error('useNavigation must be used inside NavigationProvider.');
    return value;
}
