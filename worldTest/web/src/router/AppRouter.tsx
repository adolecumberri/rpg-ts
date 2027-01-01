import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import type { AppRoute } from './routes';
import { appRoutePath, parseAppRoute } from './routes';
import { NavigationProvider, useNavigation } from './NavigationProvider';
import { ALLOW_DIRECT_ROUTES } from './flags';
import { AppStateProvider } from '../state/AppStateContext';
import type { AppState } from '../state/appState';
import { useNavigationAdapter } from '../navigation/adapter';
import { useSession, useSessionActions } from '../state/session';
import type { PendingBattle } from '../state/session';
import { useDialogueView } from '../state/dialogue';
import { DialogueModal } from '../components/dialogue/DialogueModal';
import { ButtonsPage } from '../screens/dev/ButtonsPage';
import { DevHubPage } from '../screens/dev/DevHubPage';
import { DevDialogPage } from '../screens/dev/DevDialogPage';
import { MarbleBagsPage } from '../screens/dev/MarbleBagsPage';
import { BattlegroundPage } from '../screens/dev/BattlegroundPage';
import { DevEffortPage } from '../screens/dev/DevEffortPage';
import { WorldScreen } from '../screens/world/WorldScreen';
import { MissionsScreen } from '../screens/missions/MissionsScreen';
import { PlaceMissionsScreen } from '../screens/missions/PlaceMissionsScreen';
import { MissionDetailScreen } from '../screens/missions/MissionDetailScreen';
import { MapScreen } from '../screens/map/MapScreen';
import { TeamScreen } from '../screens/team/TeamScreen';
import { CharacterScreen } from '../screens/team/CharacterScreen';
import { CharacterJobsScreen } from '../screens/team/CharacterJobsScreen';
import { CharacterSkillsScreen } from '../screens/team/CharacterSkillsScreen';
import { InventoryScreen } from '../screens/inventory/InventoryScreen';
import { ShopScreen } from '../screens/shop/ShopScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { CombatScreen } from '../screens/combat/CombatScreen';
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

function stripDialog(route: AppRoute): AppRoute {
    if (!('dialog' in route) || !route.dialog) return route;
    const { dialog: _dialog, ...parent } = route;
    return parent as AppRoute;
}

function ActiveDialogueLayer() {
    const session = useSession();
    const { openBattle } = useSessionActions();
    const { line } = useDialogueView(session);
    const { currentRoute, navigate } = useNavigation();

    if (!line) return null;
    if (currentRoute?.name === 'ui' || currentRoute?.name === 'devDialog' || currentRoute?.name === 'devEffort') {
        return null;
    }
    if (currentRoute && 'dialog' in currentRoute && currentRoute.dialog) return null;

    const handleBattle = (battle: PendingBattle) => {
        openBattle(battle);
        navigate({ name: 'combat', combatId: battle.fightId });
    };

    return <DialogueModal onBattle={handleBattle} />;
}

function Guard() {
    const { canAccess, canonicalRoute } = useNavigation();
    const location = useLocation();
    const route = parseAppRoute(location.pathname);

    if (!route || (!ALLOW_DIRECT_ROUTES && !canAccess(route))) {
        return <Navigate to={appRoutePath(canonicalRoute)} replace />;
    }

    return (
        <>
            <Outlet />
            <ActiveDialogueLayer />
        </>
    );
}

function DialogOverlay() {
    const { dialogId } = useParams();
    const session = useSession();
    const { openBattle } = useSessionActions();
    const { line } = useDialogueView(session);
    const { currentRoute, canonicalRoute, navigate } = useNavigation();
    const parentRoute = currentRoute ? stripDialog(currentRoute) : canonicalRoute;

    const close = () => navigate(parentRoute, { replace: true });
    const handleBattle = (battle: PendingBattle) => {
        openBattle(battle);
        navigate({ name: 'combat', combatId: battle.fightId }, { replace: true });
    };

    if (line) {
        return <DialogueModal onBattle={handleBattle} onDone={close} />;
    }

    return (
        <div className="dialog-backdrop">
            <div className="dialog-modal">
                <Typography variant="title" as="h2">Dialog {dialogId}</Typography>
                <Typography variant="caption" color="muted">No active dialogue queued.</Typography>
                <Button label="Close" height="sm" onClick={close} />
            </div>
        </div>
    );
}

const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export function AppRouter({ appState }: AppRouterProps) {
    return (
        <BrowserRouter basename={ROUTER_BASENAME}>
            <AppStateProvider state={appState}>
                <NavigationBridge>
                    <Routes>
                        <Route element={<Guard />}>
                            <Route index element={<CanonicalRedirect />} />
                            <Route path="inventory" element={<InventoryScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="map" element={<MapScreen />} />
                            <Route path="settings" element={<SettingsScreen />} />

                            <Route path="world/:placeId" element={<WorldScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="world/:placeId/shop/:shopId" element={<ShopScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="world/:placeId/missions" element={<PlaceMissionsScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="world/:placeId/missions/:missionId" element={<MissionDetailScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="combat/:combatId" element={<CombatScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="team" element={<TeamScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="team/:characterId" element={<CharacterScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="team/:characterId/jobs" element={<CharacterJobsScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="team/:characterId/skills" element={<CharacterSkillsScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="missions" element={<MissionsScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>
                            <Route path="missions/:missionId" element={<MissionDetailScreen />}>
                                <Route path="dialog/:dialogId" element={<DialogOverlay />} />
                            </Route>

                            <Route path="ui" element={<ButtonsPage />} />
                            <Route path="dev" element={<DevHubPage />} />
                            <Route path="dev/bags" element={<MarbleBagsPage />} />
                            <Route path="dev/battleground" element={<BattlegroundPage />} />
                            <Route path="dev/dialog" element={<DevDialogPage />} />
                            <Route path="dev/effort" element={<DevEffortPage />} />
                            <Route path="*" element={<CanonicalRedirect />} />
                        </Route>
                    </Routes>
                </NavigationBridge>
            </AppStateProvider>
        </BrowserRouter>
    );
}

export { appRoutePath };
