import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Character, TeamPosition } from '@rpg';
import { applyEnhancement, MAX_UNITS_PER_ROW, rowCountOf, WorldSession } from '@core';
import type {
    DialogueChoice,
    EquipResult,
    EquipmentSlot,
    JobsId,
    Result,
    ShopEntry,
    TravelBagTier,
    TravelEventDefinition,
    UnequipResult,
} from '@core';
import type { TransportDialogueEffect } from '@core/missions/transport/types';
import { INITIAL_DISCOVERED_REGIONS, REGIONS } from '../../constants/map';
import type { RegionId } from '../../constants/map';
import type { SaveSlotId } from '../../constants/save';
import { deleteSaveSlot, readSaveSlot, writeSaveSlot } from '../save';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import type { AppRoute } from '../../router/routes';

export type PendingBattle = {
    fightId: string;
    placeId: string;
    missionId: string;
    missionTransport?: boolean;
    reprisalPlaceId?: string;
    returnRoute?: AppRoute;
    /** Dev battleground sandbox: custom ally party + zero campaign side-effects. */
    customParty?: Character[];
    sandbox?: boolean;
};

export type SessionTravelResult =
    | {
        ok: true;
        placeId: PlaceId;
        note?: string;
        arrival?: boolean;
        pendingBattle?: PendingBattle;
        transportStarted?: boolean;
    }
    | { ok: false; reason?: string };

export type DialogueStepResult = {
    hasMore: boolean;
    pendingBattle: PendingBattle | null;
};

export type MissionAcceptResult = {
    ok: boolean;
    message: string;
};

export type MissionBattleStartResult = {
    started: boolean;
    pendingBattle: PendingBattle | null;
};

export type LoadSaveResult =
    | { ok: true; placeId: PlaceId | undefined; message: string }
    | { ok: false; message: string };

export type SessionActions = {
    /** Bumps the session revision so views & AppState re-derive from live state. */
    notify: () => void;
    /** Travels via the domain session and notifies subscribers when state changes. */
    travel: (destination: string) => SessionTravelResult;
    /** Reveals every active region on the world map. */
    revealAllRegions: () => void;
    /** Picks up a fainted ally's corpse at the current place. */
    pickUpCorpse: (characterId: string, carrierId: string) => Result;
    /** Revives a fainted character at the camp fountain. */
    reviveAtFountain: (characterId: string) => Result;
    /** Rests the party at the current place. */
    rest: () => void;
    /** Awards gold to the party. */
    awardGold: (amount: number) => void;
    /** Completes a gather/delivery place task. */
    completeTask: (task: { id?: string; itemId: string; quantity: number }) => Result;
    /** Advances the active dialogue queue by one line. */
    advanceDialogue: () => DialogueStepResult;
    /** Applies a dialogue choice's effects and advances the queue. */
    chooseDialogue: (choice: DialogueChoice) => DialogueStepResult;
    /** Checks the accept gate and starts a regular mission. */
    acceptMission: (missionId: string) => MissionAcceptResult;
    /** Cancels an active regular mission. */
    cancelMission: (missionId: string) => boolean;
    /** Starts a battle-ready regular mission fight at the current place. */
    startMissionBattle: (missionId: string) => MissionBattleStartResult;
    /** Accepts a transport mission from the board (pays commission). */
    acceptTransportMission: (missionId: string) => ReturnType<WorldSession['acceptTransportMission']>;
    /** Enters an accepted transport mission at the current origin place with chosen player ids. */
    enterTransportMissionHere: (playerIds?: string[]) => boolean;
    /** Advances an active transport run by one waypoint. */
    advanceTransportMission: (instanceId: string) => ReturnType<WorldSession['advanceTransportMission']>;
    /** Applies dialogue choice effects inside a transport waypoint event. */
    applyTransportDialogueEffects: (instanceId: string, effects: TransportDialogueEffect) => void;
    /** Advances a dialogue choice's progressive discovery tier in session.flags (0 -> 1 -> 2). */
    recordChoiceUsed: (choiceKey: string) => void;
    /** Resolves a pending transport waypoint dialogue/event. */
    resolveTransportEvent: (instanceId: string) => ReturnType<WorldSession['resolveTransportEvent']>;
    /** Delivers an active transport run and collects rewards/loot. */
    deliverTransportMission: (instanceId: string) => ReturnType<WorldSession['deliverTransportMission']>;
    /** Cancels or flees an active transport run. */
    cancelTransportMission: (instanceId: string, outcome?: 'fled' | 'cancelled' | 'failed') => boolean;
    /** Clears the pending transport end-screen summary after the player continues. */
    clearTransportSummary: () => void;
    /** Queues a mission transport battle on the session. */
    requestMissionBattle: (fightId: string, placeId: string) => void;
    /** Equips an inventory item into a character's slot. */
    equipItem: (characterId: string, itemId: string, slot: EquipmentSlot) => EquipResult;
    /** Unequips an item from a character's slot back to team inventory. */
    unequipItem: (characterId: string, slot: EquipmentSlot, index?: number) => UnequipResult;
    /** Changes a character's active held job. */
    changeJob: (characterId: string, jobId: JobsId) => Result;
    /** Sets or clears a character's secondary job slot. */
    setSecondaryJob: (characterId: string, jobId: JobsId | null) => Result;
    /** Sets or clears a passive skill slot (0 or 1). */
    setPassiveSlot: (characterId: string, slotIndex: number, skillId: string | null) => Result;
    /** Spends one pending job level-up pick to enhance a skill. */
    enhanceSkill: (characterId: string, skillId: string) => boolean;
    /** Moves a character to front/center/back formation row (capped at MAX_UNITS_PER_ROW). */
    setCharacterPosition: (characterId: string, position: TeamPosition) => boolean;
    /** Toggles whether a roster character is in the active squad. */
    toggleRosterActive: (characterId: string) => boolean;
    /** Uses a consumable item from team inventory on a character. */
    consumeInventoryItem: (itemId: string, characterId: string) => boolean;
    /** Purchases one item from a shop. */
    buyShopItem: (shopId: string, entry: ShopEntry) => ReturnType<WorldSession['buy']>;
    /** Sells one available copy of an item from team inventory. */
    sellShopItem: (itemId: string) => Result;
    /** Persists the current session into a localStorage save slot. */
    saveToSlot: (slotId: SaveSlotId) => { ok: boolean; message: string };
    /** Loads a saved session from localStorage and replaces the active session. */
    loadFromSlot: (slotId: SaveSlotId) => LoadSaveResult;
    /** Deletes a saved slot from localStorage. */
    deleteSlot: (slotId: SaveSlotId) => boolean;
    /** Resets the game to a fresh WorldSession. */
    resetSession: () => PlaceId | undefined;
    /** Draws one marble from a live travel encounter bag (dev/mission trigger). */
    drawFromMarbleBag: (tier: TravelBagTier, placeId?: string) => TravelEventDefinition | undefined;
    /** Resets a single travel encounter marble bag in the live session. */
    resetMarbleBag: (tier: TravelBagTier) => void;
    /** Registers a place-scoped or global event into a live travel encounter marble bag. */
    registerTravelEvent: (event: TravelEventDefinition) => boolean;
    /** Stages an active battle so CombatScreen owns its full context. */
    openBattle: (battle: PendingBattle) => void;
    /** Clears the active battle once the player exits combat. */
    clearBattle: () => void;
};

type SessionContextValue = {
    session: WorldSession;
    revision: number;
    discoveredRegions: readonly RegionId[];
    activeBattle: PendingBattle | null;
    actions: SessionActions;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
    session,
    onReplaceSession,
    children,
}: {
    session: WorldSession;
    onReplaceSession?: (next: WorldSession) => void;
    children: ReactNode;
}) {
    const [revision, setRevision] = useState(0);
    const [discoveredRegions, setDiscoveredRegions] = useState<readonly RegionId[]>(
        () => [...INITIAL_DISCOVERED_REGIONS],
    );
    const [activeBattle, setActiveBattle] = useState<PendingBattle | null>(null);

    const notify = useCallback(() => {
        setRevision((current) => current + 1);
    }, []);

    const openBattle = useCallback((battle: PendingBattle) => {
        setActiveBattle(battle);
        notify();
    }, [notify]);

    const clearBattle = useCallback(() => {
        setActiveBattle(null);
        notify();
    }, [notify]);

    const travel = useCallback((destination: string): SessionTravelResult => {
        const result = session.travel(destination);
        if (!result.ok) {
            return { ok: false, reason: result.reason };
        }
        const target = isPlaceId(destination) ?
            destination :
            isPlaceId(session.currentPlaceId) ?
                session.currentPlaceId :
                undefined;
        const reprisal = session.takeMissionBattleRequest();
        const pendingBattle: PendingBattle | undefined = reprisal ? {
            fightId: reprisal.fightId,
            placeId: reprisal.placeId,
            missionId: '',
            missionTransport: reprisal.missionTransport,
            reprisalPlaceId: reprisal.reprisalPlaceId,
        } : undefined;
        if (pendingBattle) {
            setActiveBattle(pendingBattle);
        }
        notify();
        if (!target) {
            return { ok: false, reason: `Unknown destination: ${destination}` };
        }
        return {
            ok: true,
            placeId: target,
            note: result.note,
            arrival: result.arrival,
            pendingBattle,
            transportStarted: Boolean(session.activeTransportRun()),
        };
    }, [session, notify]);

    const revealAllRegions = useCallback(() => {
        setDiscoveredRegions(REGIONS.map((region) => region.id));
    }, []);

    const pickUpCorpse = useCallback((characterId: string, carrierId: string): Result => {
        const result = session.pickUpCorpse(characterId, carrierId);
        notify();
        return result;
    }, [session, notify]);

    const reviveAtFountain = useCallback((characterId: string): Result => {
        const result = session.reviveAtFountain(characterId);
        notify();
        return result;
    }, [session, notify]);

    const rest = useCallback(() => {
        session.rest();
        notify();
    }, [session, notify]);

    const awardGold = useCallback((amount: number) => {
        session.awardGold(amount);
        notify();
    }, [session, notify]);

    const completeTask = useCallback((task: { id?: string; itemId: string; quantity: number }): Result => {
        const result = session.completeTask(task);
        notify();
        return result;
    }, [session, notify]);

    const advanceDialogue = useCallback((): DialogueStepResult => {
        const next = session.messages.next();
        notify();
        if (next) return { hasMore: true, pendingBattle: null };
        const pendingBattle = session.consumePendingBattle();
        if (pendingBattle) notify();
        return { hasMore: false, pendingBattle };
    }, [session, notify]);

    const chooseDialogue = useCallback((choice: DialogueChoice): DialogueStepResult => {
        for (const effect of choice.effects) {
            session.applyStoryEffect(effect);
        }
        const next = session.messages.next();
        notify();
        if (next) return { hasMore: true, pendingBattle: null };
        const pendingBattle = session.consumePendingBattle();
        if (pendingBattle) notify();
        return { hasMore: false, pendingBattle };
    }, [session, notify]);

    const acceptMission = useCallback((missionId: string): MissionAcceptResult => {
        const gate = session.missionAcceptGate(missionId);
        if (!gate.ok) {
            return { ok: false, message: gate.reason ?? 'You cannot accept this mission.' };
        }
        const ok = session.startMission(missionId);
        notify();
        return {
            ok,
            message: ok ? 'Mission accepted.' : 'Could not accept the mission.',
        };
    }, [session, notify]);

    const cancelMission = useCallback((missionId: string): boolean => {
        const ok = session.cancelMission(missionId);
        notify();
        return ok;
    }, [session, notify]);

    const startMissionBattle = useCallback((missionId: string): MissionBattleStartResult => {
        const started = session.startMissionBattle(missionId);
        let pendingBattle: PendingBattle | null = null;
        if (started && !session.messages.peek()) {
            pendingBattle = session.consumePendingBattle();
        }
        notify();
        return { started, pendingBattle };
    }, [session, notify]);

    const acceptTransportMission = useCallback((missionId: string) => {
        const result = session.acceptTransportMission(missionId);
        notify();
        return result;
    }, [session, notify]);

    const enterTransportMissionHere = useCallback((playerIds?: string[]): boolean => {
        const started = Boolean(session.enterTransportMissionHere(playerIds));
        notify();
        return started;
    }, [session, notify]);

    const advanceTransportMission = useCallback((instanceId: string) => {
        const result = session.advanceTransportMission(instanceId);
        notify();
        return result;
    }, [session, notify]);

    const applyTransportDialogueEffects = useCallback((instanceId: string, effects: TransportDialogueEffect) => {
        session.applyTransportDialogueEffects(instanceId, effects);
        notify();
    }, [session, notify]);

    const recordChoiceUsed = useCallback((choiceKey: string) => {
        session.recordChoiceUsed(choiceKey);
        notify();
    }, [session, notify]);

    const resolveTransportEvent = useCallback((instanceId: string) => {
        const result = session.resolveTransportEvent(instanceId);
        notify();
        return result;
    }, [session, notify]);

    const deliverTransportMission = useCallback((instanceId: string) => {
        const result = session.deliverTransportMission(instanceId);
        notify();
        return result;
    }, [session, notify]);

    const cancelTransportMission = useCallback(
        (instanceId: string, outcome: 'fled' | 'cancelled' | 'failed' = 'cancelled'): boolean => {
            const ok = session.cancelTransportMission(instanceId, outcome);
            notify();
            return ok;
        },
        [session, notify],
    );

    const clearTransportSummary = useCallback(() => {
        session.clearTransportSummary();
        notify();
    }, [session, notify]);

    const requestMissionBattle = useCallback((fightId: string, placeId: string) => {
        session.requestMissionBattle(fightId, placeId);
        notify();
    }, [session, notify]);

    const equipItem = useCallback((characterId: string, itemId: string, slot: EquipmentSlot): EquipResult => {
        const result = session.equipBySlot(characterId, itemId, slot);
        notify();
        return result;
    }, [session, notify]);

    const unequipItem = useCallback((characterId: string, slot: EquipmentSlot, index = 0): UnequipResult => {
        const result = session.unequipSlot(characterId, slot, index);
        notify();
        return result;
    }, [session, notify]);

    const changeJob = useCallback((characterId: string, jobId: JobsId): Result => {
        const result = session.changeJob(characterId, jobId);
        notify();
        return result;
    }, [session, notify]);

    const setSecondaryJob = useCallback((characterId: string, jobId: JobsId | null): Result => {
        const result = session.setSecondaryJob(characterId, jobId);
        notify();
        return result;
    }, [session, notify]);

    const setPassiveSlot = useCallback((characterId: string, slotIndex: number, skillId: string | null): Result => {
        const result = session.setPassiveSlot(characterId, slotIndex, skillId);
        notify();
        return result;
    }, [session, notify]);

    const enhanceSkill = useCallback((characterId: string, skillId: string): boolean => {
        const character = session.team.getCharacter(characterId) ?? session.roster.character(characterId);
        if (!character) return false;
        const applied = applyEnhancement(character, skillId);
        if (applied) notify();
        return applied;
    }, [session, notify]);

    const setCharacterPosition = useCallback((characterId: string, position: TeamPosition): boolean => {
        const activeCharacter = session.team.getCharacter(characterId);
        const character = activeCharacter ?? session.roster.character(characterId);
        if (!character) return false;
        if (character.position === position) return true;
        if (activeCharacter && rowCountOf(session.team.getAll(), position) >= MAX_UNITS_PER_ROW) {
            return false;
        }
        character.position = position;
        notify();
        return true;
    }, [session, notify]);

    const toggleRosterActive = useCallback((characterId: string): boolean => {
        const activeIds = session.roster.activeIds();
        const isActive = activeIds.includes(characterId);
        if (isActive) {
            if (activeIds.length <= 1) return false;
            session.roster.deactivate(characterId);
            session.roster.rebuildTeam(session.team);
            notify();
            return true;
        }
        const ok = session.roster.activate(characterId);
        if (ok) {
            session.roster.rebuildTeam(session.team);
            notify();
        }
        return ok;
    }, [session, notify]);

    const consumeInventoryItem = useCallback((itemId: string, characterId: string): boolean => {
        const used = session.useItemOn(itemId, characterId);
        if (used) notify();
        return used;
    }, [session, notify]);

    const buyShopItem = useCallback((shopId: string, entry: ShopEntry) => {
        const result = session.buy(shopId, entry);
        notify();
        return result;
    }, [session, notify]);

    const sellShopItem = useCallback((itemId: string): Result => {
        const result = session.sell(itemId);
        notify();
        return result;
    }, [session, notify]);

    const saveToSlot = useCallback((slotId: SaveSlotId): { ok: boolean; message: string } => {
        const snapshot = session.exportSave();
        const result = writeSaveSlot(slotId, snapshot);
        notify();
        return result.ok ?
            { ok: true, message: result.message } :
            { ok: false, message: result.reason };
    }, [session, notify]);

    const loadFromSlot = useCallback((slotId: SaveSlotId): LoadSaveResult => {
        const read = readSaveSlot(slotId);
        if (!read.ok) {
            return { ok: false, message: read.reason };
        }
        try {
            const restored = WorldSession.fromSave(read.data);
            setActiveBattle(null);
            onReplaceSession?.(restored);
            notify();
            const placeId = isPlaceId(restored.currentPlaceId) ? restored.currentPlaceId : undefined;
            return { ok: true, placeId, message: 'Save loaded.' };
        } catch (error) {
            return {
                ok: false,
                message: error instanceof Error ? error.message : 'Could not restore save.',
            };
        }
    }, [onReplaceSession, notify]);

    const deleteSlot = useCallback((slotId: SaveSlotId): boolean => {
        const deleted = deleteSaveSlot(slotId);
        if (deleted) notify();
        return deleted;
    }, [notify]);

    const resetSession = useCallback((): PlaceId | undefined => {
        const fresh = new WorldSession();
        setDiscoveredRegions([...INITIAL_DISCOVERED_REGIONS]);
        setActiveBattle(null);
        onReplaceSession?.(fresh);
        notify();
        return isPlaceId(fresh.currentPlaceId) ? fresh.currentPlaceId : undefined;
    }, [onReplaceSession, notify]);

    const drawFromMarbleBag = useCallback(
        (tier: TravelBagTier, placeId?: string): TravelEventDefinition | undefined => {
            const drawn = session.drawFromMarbleBag(tier, placeId);
            notify();
            return drawn;
        },
        [session, notify],
    );

    const resetMarbleBag = useCallback((tier: TravelBagTier) => {
        session.resetMarbleBag(tier);
        notify();
    }, [session, notify]);

    const registerTravelEvent = useCallback((event: TravelEventDefinition): boolean => {
        const added = session.registerTravelEvent(event);
        if (added) notify();
        return added;
    }, [session, notify]);

    const value = useMemo<SessionContextValue>(() => ({
        session,
        revision,
        discoveredRegions,
        activeBattle,
        actions: {
            notify,
            travel,
            revealAllRegions,
            pickUpCorpse,
            reviveAtFountain,
            rest,
            awardGold,
            completeTask,
            advanceDialogue,
            chooseDialogue,
            acceptMission,
            cancelMission,
            startMissionBattle,
            acceptTransportMission,
            enterTransportMissionHere,
            advanceTransportMission,
            applyTransportDialogueEffects,
            recordChoiceUsed,
            resolveTransportEvent,
            deliverTransportMission,
            cancelTransportMission,
            clearTransportSummary,
            requestMissionBattle,
            equipItem,
            unequipItem,
            changeJob,
            setSecondaryJob,
            setPassiveSlot,
            enhanceSkill,
            setCharacterPosition,
            toggleRosterActive,
            consumeInventoryItem,
            buyShopItem,
            sellShopItem,
            saveToSlot,
            loadFromSlot,
            deleteSlot,
            resetSession,
            drawFromMarbleBag,
            resetMarbleBag,
            registerTravelEvent,
            openBattle,
            clearBattle,
        },
    }), [
        session,
        revision,
        discoveredRegions,
        activeBattle,
        notify,
        travel,
        revealAllRegions,
        pickUpCorpse,
        reviveAtFountain,
        rest,
        awardGold,
        completeTask,
        advanceDialogue,
        chooseDialogue,
        acceptMission,
        cancelMission,
        startMissionBattle,
        acceptTransportMission,
        enterTransportMissionHere,
        advanceTransportMission,
        applyTransportDialogueEffects,
        recordChoiceUsed,
        resolveTransportEvent,
        deliverTransportMission,
        cancelTransportMission,
        clearTransportSummary,
        requestMissionBattle,
        equipItem,
        unequipItem,
        changeJob,
        setSecondaryJob,
        setPassiveSlot,
        enhanceSkill,
        setCharacterPosition,
        toggleRosterActive,
        consumeInventoryItem,
        buyShopItem,
        sellShopItem,
        saveToSlot,
        loadFromSlot,
        deleteSlot,
        resetSession,
        drawFromMarbleBag,
        resetMarbleBag,
        registerTravelEvent,
        openBattle,
        clearBattle,
    ]);

    return (
        <SessionContext.Provider value={value}>
            {children}
        </SessionContext.Provider>
    );
}

function useSessionContext(): SessionContextValue {
    const value = useContext(SessionContext);
    if (!value) {
        throw new Error('useSession must be used inside SessionProvider.');
    }
    return value;
}

export function useSession(): WorldSession {
    return useSessionContext().session;
}

export function useSessionRevision(): number {
    return useSessionContext().revision;
}

export function useDiscoveredRegions(): readonly RegionId[] {
    return useSessionContext().discoveredRegions;
}

export function useActiveBattle(): PendingBattle | null {
    return useSessionContext().activeBattle;
}

export function useSessionActions(): SessionActions {
    return useSessionContext().actions;
}
