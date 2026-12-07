import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import type { AppRoute } from './routes';
import { appRoutePath, parseAppRoute } from './routes';
import { NavigationProvider, useNavigation } from './NavigationProvider';
import { ALLOW_DIRECT_ROUTES } from './flags';
import { AppStateProvider } from '../state/AppStateContext';
import type { AppState } from '../state/appState';
import { useNavigationAdapter } from '../navigation/adapter';
import { ButtonsPage } from '../screens/dev/ButtonsPage';
import { WorldScreen } from '../screens/world/WorldScreen';
import { MissionsScreen } from '../screens/missions/MissionsScreen';
import { Typography } from '../ui/typography/Typography';
import { Button } from '../ui/buttons/Button';

type AppRouterProps = {
    appState?: AppState;
};

function NavigationBridge({ children }: { children: ReactNode }) {
    const adapter = useNavigationAdapter();
    return (
        <NavigationProvider canonicalRoute={adapter.canonicalRoute} canAccess={adapter.canAccess}>
            {children}
        </NavigationProvider>
    );
}

function CanonicalRedirect() {
    const { canonicalRoute } = useNavigation();
    return <Navigate to={appRoutePath(canonicalRoute)} replace />;
}

function Guard() {
    const { canAccess, canonicalRoute } = useNavigation();
    const location = useLocation();
    const route = parseAppRoute(location.pathname);

    if (!route || (!ALLOW_DIRECT_ROUTES && !canAccess(route))) {
        return <Navigate to={appRoutePath(canonicalRoute)} replace />;
    }

    return <Outlet />;
}

function stripDialog(route: AppRoute): AppRoute {
    if (!('dialog' in route) || !route.dialog) return route;
    const { dialog: _dialog, ...parent } = route;
    return parent as AppRoute;
}

function Page({ title }: { title: string }) {
    const params = useParams();
    return (
        <section className="placeholder-page">
            <Typography variant="title" as="h1">{title}</Typography>
            <Typography variant="caption" as="pre">{JSON.stringify(params)}</Typography>
            <Outlet />
        </section>
    );
}

function DialogOverlay() {
    const { dialogId } = useParams();
    const { currentRoute, canonicalRoute, navigate } = useNavigation();
    const parentRoute = currentRoute ? stripDialog(currentRoute) : canonicalRoute;

    return (
        <div className="dialog-backdrop">
            <div className="dialog-modal">
                <Typography variant="title" as="h2">Dialog {dialogId}</Typography>
                <Button
                    label="Close"
                    height="sm"
                    onClick={() => navigate(parentRoute, { replace: true })}
                />
            </div>
        </div>
    );
}

export function AppRouter({ appState }: AppRouterProps) {
    return (
        <BrowserRouter>
            <AppStateProvider state={appState}>
                <NavigationBridge>
                    <Routes>
                        <Route element={<Guard />}>
                            <Route index element={<CanonicalRedirect />} />
                            <Route path="inventory" element={<Page title="Inventory" />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="map" element={<Page title="Map" />} />
                            <Route path="settings" element={<Page title="Settings" />} />

                            <Route path="world/:placeId" element={<WorldScreen />}>
                                <Route path="shop/:shopId" element={<Page title="Shop" />}>
                                    <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                                </Route>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="combat/:combatId" element={<Page title="Combat" />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="team" element={<Page title="Team" />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="team/:characterId" element={<Page title="Character" />}>
                                <Route path="jobs" element={<Page title="Jobs" />}>
                                    <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                                </Route>
                                <Route path="skills" element={<Page title="Skills" />}>
                                    <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                                </Route>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="missions" element={<MissionsScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="missions/:missionId" element={<Page title="Mission" />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="ui" element={<ButtonsPage />} />
                            <Route path="*" element={<CanonicalRedirect />} />
                        </Route>
                    </Routes>
                </NavigationBridge>
            </AppStateProvider>
        </BrowserRouter>
    );
}

export { appRoutePath };
