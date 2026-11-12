import { createContext, useContext, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { InventorySlot, Team } from '@rpg';
import { WorldSession } from '@core';
import type { NPC, Place, ShopEntry } from '@core';
import { TOAST_MS } from '../constants/toast';
import { backupSave, readSave, SAVE_KEY } from './saveStorage';
import { reportError } from './reportError';

export type Route =
    | { name: 'place' }
    | { name: 'team' }
    | { name: 'character'; characterId: string }
    | { name: 'inventory' }
    | { name: 'shop'; shopId?: string }
    | { name: 'settings' }
    | { name: 'combat'; npcId?: string; placeId: string; fightId?: string; missionId?: string }
    | { name: 'hybrid'; placeId: string; fightId?: string; missionId?: string }
    | { name: 'npc'; npcId: string; placeId: string }
    | { name: 'skilltree'; characterId: string }
    | { name: 'skills' }
    | { name: 'board' }
    | { name: 'mission'; missionId: string }
    | { name: 'missions' }
    | { name: 'map' }
    | { name: 'loot' }
    | { name: 'dev' }
    | { name: 'interval' }
    | { name: 'lookaround' }
    | { name: 'fountain' }
    | { name: 'savedata' };

type GameApi = {
    session: WorldSession;
    team: Team;
    currentPlace: Place;
    npcsAtCurrent: NPC[];
    unlocked: Set<string>;
    routes: Route[];
    current: Route;
    toast: string | null;
    navigate: (route: Route) => void;
    back: () => void;
    // Resets navigation to the current place screen (used after travel).
    openPlace: () => void;
    showToast: (message: string, durationMs?: number) => void;
    save: () => void;
    load: () => void;
    reset: () => void;
    rest: () => void;
    buy: (shopId: string | undefined, entry: ShopEntry) => void;
    sell: (slot: InventorySlot) => void;
    changeJob: (characterId: string, jobId: string) => void;
    setSecondaryJob: (characterId: string, jobId: string | null) => void;
    setPassiveSlot: (characterId: string, slotIndex: number, skillId: string | null) => void;
    findNpc: (npcId: string) => NPC | undefined;
    refresh: () => void;
};

const GameContext = createContext<GameApi | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
    const sessionRef = useRef<WorldSession>();
    const startupNotice = useRef<string | null>(null);
    if (!sessionRef.current) {
        let session: WorldSession;
        let freshGame = false;
        const saved = readSave();
        if (saved.ok) {
            try {
                session = WorldSession.fromSave(saved.data);
            } catch (error) {
                reportError('load startup save', error);
                backupSave();
                startupNotice.current = 'Could not restore the save; starting a new game (a backup was kept).';
                session = new WorldSession();
                freshGame = true;
            }
        } else {
            if (saved.reason !== 'No save found.') {
                reportError('read startup save', saved.reason);
                backupSave();
                startupNotice.current = `${saved.reason} Starting a new game (a backup was kept).`;
            }
            session = new WorldSession();
            freshGame = true;
        }
        sessionRef.current = session;

        // The act-1 opening (the captain's welcome and the branch
        // choice) fires once per NEW game — never on load, so a saved
        // game never replays its opening.
        if (freshGame) {
            session.beginStory();
        }
    }
    const session = sessionRef.current;

    const [routes, setRoutes] = useState<Route[]>([{ name: 'place' }]);
    const [toast, setToast] = useState<string | null>(startupNotice.current);
    const [version, bump] = useReducer((x: number) => x + 1, 0);
    const toastTimer = useRef<number | undefined>(undefined);

    const current = routes[routes.length - 1];
    const currentPlace = session.currentPlace;
    const npcsAtCurrent = session.npcsAt(session.currentPlaceId);

    const showToast = (message: string, durationMs: number = TOAST_MS.default) => {
        setToast(message);
        if (toastTimer.current) window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), durationMs);
    };

    const navigate = (route: Route) => setRoutes((rs) => [...rs, route]);
    const back = () => setRoutes((rs) => (rs.length > 1 ? rs.slice(0, -1) : rs));
    const openPlace = () => setRoutes([{ name: 'place' }]);

    const save = () => {
        try {
            window.localStorage.setItem(SAVE_KEY, JSON.stringify(session.exportSave()));
            showToast('Game saved.');
        } catch (error) {
            reportError('save game', error);
            showToast('Could not save.');
        }
    };

    const load = () => {
        const saved = readSave();
        if (!saved.ok) {
            if (saved.reason !== 'No save found.') reportError('read save', saved.reason);
            showToast(saved.reason);
            return;
        }
        try {
            sessionRef.current = WorldSession.fromSave(saved.data);
            setRoutes([{ name: 'place' }]);
            bump();
            showToast('Game loaded.');
        } catch (error) {
            reportError('load save', error);
            backupSave();
            showToast('Save could not be loaded; the raw save was kept as a backup.');
        }
    };

    // Wipes the stored save and starts a fresh world (testing reset).
    const reset = () => {
        try {
            window.localStorage.removeItem(SAVE_KEY);
        } catch (error) {
            reportError('reset save', error);
        }
        sessionRef.current = new WorldSession();
        sessionRef.current.beginStory();
        setRoutes([{ name: 'place' }]);
        bump();
        showToast('New game started.');
    };

    const rest = () => {
        session.rest();
        bump();
        showToast('Your party is fully rested.');
    };

    const buy = (shopId: string | undefined, entry: ShopEntry) => {
        const result = session.buy(shopId ?? '', entry);
        bump();
        if (result === 'ok') showToast(`Purchased ${entry.item.name}.`);
        else if (result === 'sold_out') showToast('That item is sold out.');
        else if (result === 'inventory_full') showToast('Inventory is full.');
        else showToast('Not enough gold.');
    };

    const sell = (slot: InventorySlot) => {
        const ok = session.sell(slot.item.id);
        bump();
        showToast(ok ? `Sold ${slot.item.name}.` : 'No available copies to sell.');
    };

    const changeJob = (characterId: string, jobId: string) => {
        const result = session.changeJob(characterId, jobId);
        bump();
        showToast(result.message);
    };

    const setSecondaryJob = (characterId: string, jobId: string | null) => {
        const result = session.setSecondaryJob(characterId, jobId);
        bump();
        showToast(result.message);
    };

    const setPassiveSlot = (characterId: string, slotIndex: number, skillId: string | null) => {
        const result = session.setPassiveSlot(characterId, slotIndex, skillId);
        bump();
        showToast(result.message);
    };

    const api = useMemo<GameApi>(
        () => ({
            session,
            team: session.team,
            currentPlace,
            npcsAtCurrent,
            unlocked: session.unlocked,
            routes,
            current,
            toast,
            navigate,
            back,
            openPlace,
            showToast,
            save,
            rest,
            buy,
            sell,
            changeJob,
            setSecondaryJob,
            setPassiveSlot,
            findNpc: session.findNpc.bind(session),
            refresh: bump,
            load,
            reset,
        }),
        // The api is rebuilt only when the observable state changes; the
        // handler functions are stable closures over the session.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [version, currentPlace, npcsAtCurrent, routes, current, toast],
    );

    return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameApi {
    const ctx = useContext(GameContext);
    if (!ctx) throw new Error('useGame must be used within a GameProvider');
    return ctx;
}
