import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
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

function WildcardRedirect() {
    const { canonicalRoute } = useNavigation();
    return <Navigate to={appRoutePath(canonicalRoute)} replace />;
}

function HomeRedirect() {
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

function Page({ title }: { title: string }) {
    const params = useParams();
    return (
        <section>
            <h1>{title}</h1>
            <pre>{JSON.stringify(params)}</pre>
            <Outlet />
        </section>
    );
}

function DialogOverlay() {
    const { dialogId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const parts = location.pathname.split('/').filter(Boolean);
    const dialogIndex = parts.lastIndexOf('dialog');
    const parent = `/${parts.slice(0, dialogIndex).join('/')}`;

    return (
        <div className="dialog-backdrop">
            <div className="dialog-modal">
                <h2>Dialog {dialogId}</h2>
                <button type="button" onClick={() => navigate(parent, { replace: true })}>
                    Close
                </button>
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
                            <Route index element={<HomeRedirect />} />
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

                            <Route path="team" element={<Page title="Team" />} />
                            <Route path="team/:characterId" element={<Page title="Character" />}>
                                <Route path="jobs" element={<Page title="Jobs" />}>
                                    <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                                </Route>
                                <Route path="skills" element={<Page title="Skills" />}>
                                    <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                                </Route>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="missions" element={<MissionsScreen />} />
                            <Route path="missions/:missionId" element={<Page title="Mission" />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="ui" element={<ButtonsPage />} />
                            <Route path="*" element={<WildcardRedirect />} />
                        </Route>
                    </Routes>
                </NavigationBridge>
            </AppStateProvider>
        </BrowserRouter>
    );
}

/** The route for the current URL, or the fallback route. */
export function currentRoute(fallback: AppRoute = { name: 'home' }): AppRoute {
    return parseAppRoute(window.location.pathname) ?? fallback;
}

export { appRoutePath };
