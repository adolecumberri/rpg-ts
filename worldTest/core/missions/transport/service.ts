import type {
    AcceptTransportResult,
    SavedTransportCompletion,
    SavedTransportInstance,
    TransportCancelOutcome,
    TransportCargoState,
    TransportDelivery,
    TransportDialogueEffect,
    TransportEvent,
    TransportEventContext,
    TransportMissionDefinition,
    TransportMissionInstance,
    TransportStepOutcome,
    TransportWaypointEvent,
    TransportServiceDeps,
} from './types';
import { isFightId } from '../../config/fights';
import type { PlaceId } from '../../constants/placeIds';
import type { TravelBagTier } from './encounterBag';
import { applyCargoDelta, gradeCargo } from './delivery';
import { grantGuildJobXp } from './settlement';
import { isLevel } from '../../types/level';
import { MISSION_TYPE } from '../../xp/xpConfig';

// ---------------------------------------------------------------------------
// Transport mission engine.
//
// Owns accepted/running/finished instances and the per-origin FIFO. It does
// not know about React, the world map, combat or the save format; those are
// adapters around this service.
// ---------------------------------------------------------------------------

type AdvanceResult =
    | {
        ok: true;
        instance: TransportMissionInstance;
        done: boolean;
        event?: TransportEvent;
        outcome?: TransportStepOutcome;
        message?: string;
    }
    | { ok: false; message: string };

type DeliveryResult =
    | {
        ok: true;
        instance: TransportMissionInstance;
        delivery: TransportDelivery;
        jobLevelUps: string[];
    }
    | { ok: false; message: string };

export class TransportMissionService {
    private definitions = new Map<string, TransportMissionDefinition>();
    private instances = new Map<string, TransportMissionInstance>();
    private activeByMission = new Map<string, string>();
    private completed = new Map<string, number | undefined>();
    private acceptedSeq = 0;

    constructor(private readonly deps: TransportServiceDeps) {}

    register(definition: TransportMissionDefinition): void {
        const issues = validateTransportDefinition(definition);
        if (issues.length > 0) {
            throw new Error(`Invalid transport mission '${definition.id}': ${issues.join('; ')}`);
        }
        this.definitions.set(definition.id, definition);
    }

    mission(missionId: string): TransportMissionDefinition | undefined {
        return this.definitions.get(missionId);
    }

    missions(): TransportMissionDefinition[] {
        return Array.from(this.definitions.values());
    }

    instanceForMission(missionId: string): TransportMissionInstance | undefined {
        const id = this.activeByMission.get(missionId);
        return id ? this.instances.get(id) : undefined;
    }

    instance(instanceId: string): TransportMissionInstance | undefined {
        return this.instances.get(instanceId);
    }

    active(): TransportMissionInstance | undefined {
        for (const instance of this.instances.values()) {
            if (instance.status === 'running') return instance;
        }
        return undefined;
    }

    all(): TransportMissionInstance[] {
        return Array.from(this.instances.values());
    }

    isCompleted(missionId: string): boolean {
        return this.completed.has(missionId);
    }

    /** Whether a transport mission may currently appear on a board and be accepted. */
    canOffer(missionId: string, placeId?: PlaceId): boolean {
        const definition = this.definitions.get(missionId);
        if (!definition) return false;
        if (this.activeByMission.has(missionId)) return false;
        if (placeId) {
            const boards = definition.availableAt ?? [definition.originPlaceId];
            if (boards.indexOf(placeId) === -1) return false;
        }
        const hasFlag = this.deps.hasFlag;
        if (hasFlag && definition.requiredFlags?.some((flag) => !hasFlag(flag))) return false;
        if (hasFlag && definition.forbiddenFlags?.some((flag) => hasFlag(flag))) return false;
        if (!this.completed.has(missionId)) return true;
        if (!definition.repeatable) return false;
        if (!definition.monthly) return true;
        const lastMonth = this.completed.get(missionId);
        const currentMonth = this.deps.month?.();
        if (lastMonth === undefined || currentMonth === undefined) return true;
        return currentMonth > lastMonth;
    }

    /** Transport missions currently offered at the given place's mission board. */
    availableAt(placeId: PlaceId): TransportMissionDefinition[] {
        return this.missions().filter((mission) => this.canOffer(mission.id, placeId));
    }

    /** Accepted instances at one origin, oldest acceptance first. */
    pendingAt(placeId: string): TransportMissionInstance[] {
        return this.all()
            .filter((entry) => entry.status === 'accepted' && this.definitionOf(entry).originPlaceId === placeId)
            .sort((left, right) => left.acceptedSeq - right.acceptedSeq);
    }

    /** The only trigger that may fire when entering the place. */
    headAt(placeId: string): TransportMissionInstance | undefined {
        return this.pendingAt(placeId)[0];
    }

    /** Accept: pay the commission and create an accepted instance. */
    accept(missionId: string): AcceptTransportResult {
        const definition = this.definitions.get(missionId);
        if (!definition) {
            return { ok: false, message: 'Unknown transport mission.', reason: 'unknown_mission' };
        }
        if (this.activeByMission.has(missionId)) {
            return { ok: false, message: 'That mission is already accepted.', reason: 'already_accepted' };
        }
        const hasFlag = this.deps.hasFlag;
        if (hasFlag && definition.requiredFlags?.some((flag) => !hasFlag(flag))) {
            return { ok: false, message: 'This mission is not available yet.', reason: 'locked' };
        }
        if (hasFlag && definition.forbiddenFlags?.some((flag) => hasFlag(flag))) {
            return { ok: false, message: 'This mission is no longer available.', reason: 'locked' };
        }
        if (this.completed.has(missionId) && !definition.repeatable) {
            return { ok: false, message: 'That mission is already completed.', reason: 'already_completed' };
        }
        if (definition.monthly && this.completed.has(missionId)) {
            const lastMonth = this.completed.get(missionId);
            const currentMonth = this.deps.month?.();
            if (lastMonth !== undefined && currentMonth !== undefined && currentMonth <= lastMonth) {
                return {
                    ok: false,
                    message: 'Already completed this month. Come back next month.',
                    reason: 'monthly_cooldown',
                };
            }
        }
        if (this.deps.gold() < definition.commission) {
            return { ok: false, message: 'Not enough gold to accept this mission.', reason: 'insufficient_gold' };
        }
        if (!this.deps.spendGold(definition.commission)) {
            return { ok: false, message: 'The commission could not be paid.', reason: 'payment_failed' };
        }

        this.acceptedSeq += 1;
        const instance: TransportMissionInstance = {
            instanceId: `${missionId}#${this.acceptedSeq}`,
            missionId,
            status: 'accepted',
            acceptedSeq: this.acceptedSeq,
            acceptedDay: this.deps.day(),
            cursor: 0,
            cargo: startingCargo(definition),
        };
        this.instances.set(instance.instanceId, instance);
        this.activeByMission.set(missionId, instance.instanceId);
        this.deps.onAccepted?.(instance, definition);
        return { ok: true, message: `${definition.title} accepted.`, value: instance };
    }

    /** Entering the origin fires only the FIFO head. */
    enterHeadAt(placeId: string): TransportMissionInstance | undefined {
        const head = this.headAt(placeId);
        if (!head) return undefined;
        head.status = 'running';
        return head;
    }

    /**
     * Resolve the next waypoint. `nada` consumes the slot immediately.
     * A battle/dialogue key stays pending until `resolvePending` is called
     * by the layer that ran it.
     */
    advance(instanceId: string, context: TransportEventContext = {}): AdvanceResult {
        const instance = this.instances.get(instanceId);
        if (!instance) return { ok: false, message: 'Unknown transport instance.' };
        if (instance.status !== 'running') {
            return { ok: false, message: 'The mission is not running.' };
        }
        if (instance.pendingBattleId || instance.pendingDialogueId) {
            return { ok: false, message: 'Resolve the current event first.' };
        }
        const definition = this.definitionOf(instance);
        if (instance.cursor >= definition.waypoints.length) {
            return { ok: true, instance, done: true };
        }

        const key = definition.sequence[instance.cursor];
        if (key === 'nada') {
            const event = definition.events?.[definition.waypoints[instance.cursor]];
            const applies = Boolean(event && this.eventApplies(event, context));
            if (applies) this.applyEvent(instance, event);
            instance.cursor += 1 + Math.max(0, event?.skip ?? 0);
            const hasPayload = Boolean(
                applies && event && (
                    event.message ||
                    event.gold ||
                    (event.items && event.items.length > 0) ||
                    event.cargo
                ),
            );
            const isHazard = Boolean(
                event?.cargo && ((event.cargo.integrity ?? 0) < 0 || (event.cargo.quantity ?? 0) < 0),
            );
            const outcome: TransportStepOutcome | undefined = hasPayload && event ? {
                kind: isHazard ? 'hazard' : 'treasure',
                title: isHazard ? 'Road Hazard' : 'Roadside Find',
                message: event.message,
                gold: event.gold,
                cargo: event.cargo,
                items: event.items,
            } : undefined;
            return {
                ok: true,
                instance,
                done: instance.cursor >= definition.waypoints.length,
                outcome,
                message: applies ? event?.message : undefined,
            };
        }
        if (key === 'commun' || key === 'common' || key === 'raro' || key === 'rare' || key === 'very_rare' || key === 'unique') {
            const tier: TravelBagTier =
                key === 'commun' || key === 'common' ?
                    'common' :
                    key === 'raro' || key === 'rare' ?
                        'rare' :
                        key;
            const drawn = this.deps.drawTravelEvent?.(tier, definition.originPlaceId);
            if (drawn?.kind === 'battle' && drawn.fightId) {
                instance.pendingBattleId = drawn.fightId;
                return {
                    ok: true,
                    instance,
                    done: false,
                    event: { kind: 'battle', id: drawn.fightId },
                    outcome: {
                        kind: 'battle',
                        title: drawn.title,
                        rarity: drawn.rarity,
                        fightId: drawn.fightId,
                        message: drawn.message,
                    },
                    message: drawn.message,
                };
            }
            if (drawn?.kind === 'dialogue' && drawn.dialogueId && definition.dialogues?.[drawn.dialogueId]) {
                instance.pendingDialogueId = drawn.dialogueId;
                return {
                    ok: true,
                    instance,
                    done: false,
                    event: { kind: 'dialogue', id: drawn.dialogueId },
                    message: drawn.message,
                };
            }
            if (drawn?.effects) {
                if (drawn.effects.cargo) instance.cargo = applyCargoDelta(instance.cargo, drawn.effects.cargo);
                if (drawn.effects.gold) this.deps.addGold?.(drawn.effects.gold);
                for (const item of drawn.effects.items ?? []) this.deps.addItem?.(item.itemId, item.quantity);
            }
            const event = definition.events?.[definition.waypoints[instance.cursor]];
            if (this.eventApplies(event, context)) this.applyEvent(instance, event);
            instance.cursor += 1 + Math.max(0, event?.skip ?? 0);
            const isHazard = Boolean(
                drawn?.effects?.cargo &&
                ((drawn.effects.cargo.integrity ?? 0) < 0 || (drawn.effects.cargo.quantity ?? 0) < 0),
            );
            const outcome: TransportStepOutcome | undefined = drawn ? {
                kind: drawn.kind === 'treasure' ? 'treasure' : isHazard ? 'hazard' : 'event',
                title: drawn.title,
                rarity: drawn.rarity,
                message: drawn.message ?? event?.message,
                gold: drawn.effects?.gold,
                cargo: drawn.effects?.cargo,
                items: drawn.effects?.items,
            } : undefined;
            return {
                ok: true,
                instance,
                done: instance.cursor >= definition.waypoints.length,
                outcome,
                message: drawn?.message ?? event?.message,
            };
        }
        if (key.startsWith('batalla_')) {
            const fightId = key.slice('batalla_'.length);
            if (!isFightId(fightId)) {
                return { ok: false, message: `Unknown fight id '${fightId}' in transport sequence.` };
            }
            instance.pendingBattleId = fightId;
            return {
                ok: true,
                instance,
                done: false,
                event: { kind: 'battle', id: fightId },
                outcome: {
                    kind: 'battle',
                    title: 'Ambush on the Road',
                    fightId,
                    message: 'Hostiles block the caravan route ahead!',
                },
            };
        }
        if (key.startsWith('dialog_')) {
            instance.pendingDialogueId = key.slice('dialog_'.length);
            return {
                ok: true,
                instance,
                done: false,
                event: { kind: 'dialogue', id: instance.pendingDialogueId },
            };
        }
        return { ok: false, message: `Sequence key '${key}' is not implemented yet.` };
    }

    /** Marks the pending battle/dialogue resolved and consumes the waypoint. */
    applyDialogueEffects(instanceId: string, effects: TransportDialogueEffect): boolean {
        const instance = this.instances.get(instanceId);
        if (!instance || instance.status !== 'running') return false;
        if (effects.cargo) instance.cargo = applyCargoDelta(instance.cargo, effects.cargo);
        if (effects.gold) this.deps.addGold?.(effects.gold);
        for (const item of effects.items ?? []) this.deps.addItem?.(item.itemId, item.quantity);
        return true;
    }

    resolvePending(instanceId: string, context: TransportEventContext = {}): AdvanceResult {
        const instance = this.instances.get(instanceId);
        if (!instance) return { ok: false, message: 'Unknown transport instance.' };
        if (!instance.pendingBattleId && !instance.pendingDialogueId) {
            return { ok: false, message: 'There is no pending event.' };
        }
        instance.pendingBattleId = undefined;
        instance.pendingDialogueId = undefined;
        const definition = this.definitionOf(instance);
        const event = definition.events?.[definition.waypoints[instance.cursor]];
        if (this.eventApplies(event, context)) this.applyEvent(instance, event);
        instance.cursor += 1 + Math.max(0, event?.skip ?? 0);
        return {
            ok: true,
            instance,
            done: instance.cursor >= this.definitionOf(instance).waypoints.length,
        };
    }

    /** Grade the cargo at the destination and close the instance. */
    deliver(instanceId: string): DeliveryResult {
        const instance = this.instances.get(instanceId);
        if (!instance) return { ok: false, message: 'Unknown transport instance.' };
        if (instance.status !== 'running') {
            return { ok: false, message: 'The mission is not running.' };
        }
        const definition = this.definitionOf(instance);
        if (instance.cursor < definition.waypoints.length) {
            return { ok: false, message: 'The route is not complete.' };
        }
        const delivery = gradeCargo(instance.cargo, definition.rewards);
        instance.grade = delivery.grade;
        instance.rewardGold = delivery.rewardGold;
        instance.outcome = delivery.completed ? 'delivered' : 'failed';
        instance.status = 'finished';
        this.activeByMission.delete(instance.missionId);
        if (delivery.completed) {
            this.completed.set(instance.missionId, this.deps.month?.());
            this.deps.onCompleted?.(instance, definition);
        }
        const jobLevelUps = delivery.completed ?
            grantGuildJobXp(this.deps.guild?.() ?? [], MISSION_TYPE.TRANSPORT) :
            [];
        if (jobLevelUps.length > 0) delivery.jobLevelUps = jobLevelUps;
        return { ok: true, instance, delivery, jobLevelUps };
    }

    cancel(instanceId: string, outcome: TransportCancelOutcome = 'cancelled'): boolean {
        const instance = this.instances.get(instanceId);
        if (!instance || instance.status === 'finished') return false;
        const definition = this.definitions.get(instance.missionId);
        instance.status = 'finished';
        instance.outcome = outcome;
        instance.rewardGold = 0;
        this.activeByMission.delete(instance.missionId);
        if (outcome === 'fled' && definition) this.deps.onFled?.(instance, definition);
        return true;
    }

    snapshotCompleted(): SavedTransportCompletion[] {
        return Array.from(this.completed.entries()).map(([missionId, lastMonth]) => ({
            missionId,
            lastMonth,
        }));
    }

    restoreCompleted(saved: SavedTransportCompletion[]): void {
        this.completed.clear();
        for (const entry of saved) {
            if (!this.definitions.has(entry.missionId)) continue;
            this.completed.set(entry.missionId, entry.lastMonth);
        }
    }

    /** Save the accepted instances only; a running gauntlet is never persisted. */
    snapshot(): SavedTransportInstance[] {
        return this.all()
            .filter((instance) => instance.status === 'accepted')
            .map((instance) => ({
                instanceId: instance.instanceId,
                missionId: instance.missionId,
                acceptedSeq: instance.acceptedSeq,
                acceptedDay: instance.acceptedDay,
                cursor: instance.cursor,
                cargo: { ...instance.cargo },
            }));
    }

    restore(saved: SavedTransportInstance[]): void {
        for (const entry of saved) {
            if (!this.definitions.has(entry.missionId)) continue;
            if (this.activeByMission.has(entry.missionId)) continue;
            const instance: TransportMissionInstance = {
                instanceId: entry.instanceId,
                missionId: entry.missionId,
                status: 'accepted',
                acceptedSeq: entry.acceptedSeq,
                acceptedDay: entry.acceptedDay,
                cursor: entry.cursor,
                cargo: { ...entry.cargo },
            };
            this.instances.set(instance.instanceId, instance);
            this.activeByMission.set(instance.missionId, instance.instanceId);
            this.acceptedSeq = Math.max(this.acceptedSeq, entry.acceptedSeq);
        }
    }

    private eventApplies(event: TransportWaypointEvent | undefined, context: TransportEventContext): boolean {
        if (!event?.requires) return true;
        if (event.requires.minPlayers !== undefined && (context.partySize ?? 0) < event.requires.minPlayers) {
            return false;
        }
        const requiredItem = event.requires.item;
        if (requiredItem && (context.itemCount?.(requiredItem.itemId) ?? 0) < requiredItem.quantity) {
            return false;
        }
        return true;
    }

    private applyEvent(instance: TransportMissionInstance, event: TransportWaypointEvent | undefined): void {
        if (!event) return;
        if (event.cargo) instance.cargo = applyCargoDelta(instance.cargo, event.cargo);
        if (event.gold) this.deps.addGold?.(event.gold);
        for (const item of event.items ?? []) this.deps.addItem?.(item.itemId, item.quantity);
    }

    private definitionOf(instance: TransportMissionInstance): TransportMissionDefinition {
        const definition = this.definitions.get(instance.missionId);
        if (!definition) throw new Error(`Missing transport definition '${instance.missionId}'.`);
        return definition;
    }
}

function startingCargo(definition: TransportMissionDefinition): TransportCargoState {
    return {
        integrity: 100,
        quantity: definition.cargo.maxQuantity,
        maxQuantity: definition.cargo.maxQuantity,
    };
}

export function validateTransportDefinition(definition: TransportMissionDefinition): string[] {
    const issues: string[] = [];
    if (!definition.id) issues.push('missing id');
    if (!definition.originPlaceId) issues.push('missing originPlaceId');
    if (!definition.destinationPlaceId) issues.push('missing destinationPlaceId');
    if (definition.originPlaceId === definition.destinationPlaceId) {
        issues.push('origin and destination are the same place');
    }
    if (definition.waypoints.length === 0) issues.push('route needs at least one waypoint');
    if (new Set(definition.waypoints).size !== definition.waypoints.length) {
        issues.push('waypoints must be unique');
    }
    const invalidEndpoint = definition.waypoints.some(
        (id) => !id || (id as string) === definition.originPlaceId || (id as string) === definition.destinationPlaceId,
    );
    if (invalidEndpoint) {
        issues.push('waypoints cannot be empty or repeat an endpoint');
    }
    for (const key of definition.sequence) {
        if (!/^(nada|commun|common|raro|rare|very_rare|unique|batalla_.+|dialog_.+)$/.test(key)) {
            issues.push(`unknown sequence key '${key}'`);
        } else if (key.startsWith('batalla_') && !isFightId(key.slice('batalla_'.length))) {
            issues.push(`unknown fight '${key.slice('batalla_'.length)}'`);
        }
    }
    if (definition.sequence.length !== definition.waypoints.length) {
        issues.push(
            `sequence length ${definition.sequence.length} does not match ` +
            `${definition.waypoints.length} intermediate waypoints`,
        );
    }
    if (definition.level !== undefined && !isLevel(definition.level)) {
        issues.push('level must be between 1 and 100');
    }
    if (!Number.isInteger(definition.cargo.maxQuantity) || definition.cargo.maxQuantity <= 0) {
        issues.push('cargo.maxQuantity must be a positive integer');
    }
    for (const escort of definition.escorts ?? []) {
        const invalidHp = escort.hp !== undefined ?
            (!Number.isInteger(escort.hp) || escort.hp <= 0) :
            !escort.jobId;
        if (!escort.id || !escort.name || invalidHp) {
            issues.push(`invalid escort '${escort.id || '?'}'`);
        }
    }
    for (const npc of definition.npcs ?? []) {
        const invalidHp = npc.hp !== undefined ?
            (!Number.isInteger(npc.hp) || npc.hp <= 0) :
            !npc.jobId;
        if (!npc.id || !npc.name || invalidHp) {
            issues.push(`invalid npc '${npc.id || '?'}'`);
        }
    }
    if (definition.party && (!Number.isInteger(definition.party.playerSlots) || definition.party.playerSlots <= 0)) {
        issues.push('party.playerSlots must be a positive integer');
    }
    if (definition.reprisal) {
        if (!definition.reprisal.placeId) issues.push('reprisal.placeId is required');
        if (!definition.reprisal.battle?.id) issues.push('reprisal.battle.id is required');
        if (!Number.isInteger(definition.reprisal.battle?.count) || definition.reprisal.battle.count <= 0) {
            issues.push('reprisal.battle.count must be positive');
        }
    }
    for (const key of definition.sequence) {
        if (key.startsWith('dialog_') && !definition.dialogues?.[key.slice('dialog_'.length)]) {
            issues.push(`dialog '${key.slice('dialog_'.length)}' has no lines`);
        }
    }
    for (const waypointId of Object.keys(definition.events ?? {})) {
        if ((definition.waypoints as readonly string[]).indexOf(waypointId) === -1) {
            issues.push(`event '${waypointId}' is not a waypoint`);
        }
    }
    for (const entry of definition.loot ?? []) {
        if (!entry.itemId || !Number.isInteger(entry.quantity) || entry.quantity <= 0) {
            issues.push('loot entries need an itemId and a positive quantity');
        }
    }
    for (const [tier, value] of Object.entries(definition.rewards)) {
        if (!Number.isInteger(value) || value < 0) {
            issues.push(`rewards.${tier} must be a non-negative integer`);
        }
    }
    return issues;
}
