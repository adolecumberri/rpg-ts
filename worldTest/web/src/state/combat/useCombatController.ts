import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Character } from '@rpg';
import {
    BattleTracker,
    buildHybridCombat,
    getFight,
    resolveFight,
    specOf,
    trackHybridEvent,
} from '@core';
import type {
    BattleReport,
    CombatEndResult,
    FightDefinition,
    HybridAutoEvent,
    HybridCombatant,
    HybridManualEvent,
    HybridSetup,
    WorldSession,
} from '@core';
import {
    COMBAT_ANIMATION_TIMING,
    COMBAT_OUTCOME_TITLE,
    COMBAT_TURN_PREVIEW_LENGTH,
    SMALL_BATTLE_LIMIT,
} from '../../constants/combat';
import { SPRITES, animationMsOf, spriteRoleOf } from '../../assets/sprites';
import { effectAnimationFor } from '../../assets/effects';
import type { BattleEffect } from '../../assets/effects';
import type { PendingBattle } from '../session';
import type { RewardSummary } from '../../components/missions/RewardModal';
import { floatingHitsFor, useFloatingHits } from './floatingDamage';
import type { FloatingHit } from './floatingDamage';

export type TurnQueueEntry = {
    id: string;
    enemy: boolean;
};

export type CombatOutcomeState = {
    result: 'won' | 'lost' | 'fled';
    outcome: CombatEndResult;
    summary: RewardSummary;
    report: BattleReport;
};

export type CombatController = {
    fight: FightDefinition | undefined;
    setup: HybridSetup | null;
    smallArena: boolean;
    round: number;
    prompt: HybridManualEvent | null;
    currentActorId: string | null;
    upcoming: readonly TurnQueueEntry[];
    acting: { actorId: string; nonce: number } | null;
    effects: readonly BattleEffect[];
    hits: readonly FloatingHit[];
    log: string;
    endState: CombatOutcomeState | null;
    pickTarget: (targetId: string) => void;
    pickSkill: (skillId: string, targetIds?: string | string[]) => void;
    pickItem: (itemId: string, targetId: string) => void;
    flee: () => void;
    removeEffect: (id: string) => void;
    removeHit: (id: number) => void;
    dismissEndModal: () => void;
};

function lookupFight(fightId: string): FightDefinition | undefined {
    return getFight(fightId) ?? resolveFight(fightId);
}

/**
 * Owns the live hybrid combat engine, Pokémon-style turn scheduler, battle
 * animations, floating damage projections, and end-of-fight session settlement.
 */
export function useCombatController(
    session: WorldSession,
    battle: PendingBattle,
    stageRef: RefObject<HTMLElement | null>,
    onSessionMutated: () => void,
): CombatController {
    const fight = lookupFight(battle.fightId);

    const [, setVersion] = useState(0);
    const [prompt, setPrompt] = useState<HybridManualEvent | null>(null);
    const [currentActorId, setCurrentActorId] = useState<string | null>(null);
    const [effects, setEffects] = useState<BattleEffect[]>([]);
    const [acting, setActing] = useState<{ actorId: string; nonce: number } | null>(null);
    const [log, setLog] = useState('');
    const [endState, setEndState] = useState<CombatOutcomeState | null>(null);

    const trackerRef = useRef(new BattleTracker());
    const killsRef = useRef<{ enemyId: string; killerId: string }[]>([]);
    const setupRef = useRef<HybridSetup | null>(null);
    const settledRef = useRef(false);
    const orderRef = useRef<TurnQueueEntry[]>([]);
    const upcomingRef = useRef<TurnQueueEntry[]>([]);
    const stepTimerRef = useRef<number | null>(null);
    const roundRef = useRef(0);
    const startedRef = useRef(false);
    const effectIdRef = useRef(0);
    const nonceRef = useRef(0);

    const { hits, removeHit, spawnOver } = useFloatingHits(stageRef);

    const handleAutoEvent = (event: HybridAutoEvent) => {
        trackHybridEvent(trackerRef.current, event);
        if (event.kills && event.kills.length > 0) {
            for (const kill of event.kills) {
                killsRef.current.push({ enemyId: kill.targetId, killerId: kill.killerId });
            }
        } else if (!event.targetAlive && event.targetId) {
            killsRef.current.push({ enemyId: event.targetId, killerId: event.actorId });
        }

        for (const projection of floatingHitsFor(event)) {
            spawnOver(projection.targetId, projection.parts, projection.text);
        }
    };

    if (!setupRef.current && fight) {
        setupRef.current = buildHybridCombat(session, fight, {
            onAction: handleAutoEvent,
            party: battle.customParty ?
                battle.customParty :
                battle.missionTransport ?
                    session.activeTransportPartyMembers().map((member) => member.character) :
                    undefined,
            preserveMana: Boolean(battle.missionTransport),
            missionLevel: session.missionLevelOf(battle.missionId),
        });
    }
    const setup = setupRef.current;

    const actorOf = (actorId: string): Character | undefined => {
        const current = setupRef.current;
        return current ?
            current.allies.concat(current.enemies).find((entry) => entry.id === actorId) :
            undefined;
    };

    const actionDurationOf = (event: HybridAutoEvent): number => {
        const actor = actorOf(event.actorId);
        const role = actor ? SPRITES[spriteRoleOf(actor) ?? 'warrior'] : SPRITES.warrior;
        const poseMs = role.attack ? animationMsOf(role.attack) : 0;
        const spec = event.skillId ? specOf(event.skillId) : undefined;
        const kind = event.damageByKind?.magical ? 'magical' : 'physical';
        const effectMs = event.damage > 0 || (event.heal ?? 0) > 0 ?
            animationMsOf(effectAnimationFor(spec, kind)) :
            0;
        return Math.min(
            COMBAT_ANIMATION_TIMING.maxActionWaitMs,
            Math.max(COMBAT_ANIMATION_TIMING.minActionWaitMs, Math.max(poseMs, effectMs)),
        );
    };

    const spawnEffect = (event: HybridAutoEvent) => {
        const spec = event.skillId ? specOf(event.skillId) : undefined;
        if (event.damage <= 0 && (event.heal ?? 0) <= 0) return;
        const kind = event.damageByKind?.magical ? 'magical' : 'physical';
        const targetId = event.targetIds?.[0] ?? event.targetId ?? event.actorId;
        setEffects((previous) => [...previous, {
            id: `fx_${++effectIdRef.current}`,
            targetId,
            animation: effectAnimationFor(spec, kind),
        }]);
    };

    const settle = (result: 'won' | 'lost' | 'fled') => {
        if (settledRef.current || !setup || !fight) return;
        settledRef.current = true;
        if (stepTimerRef.current !== null) {
            window.clearTimeout(stepTimerRef.current);
            stepTimerRef.current = null;
        }
        setPrompt(null);
        const affinityXp = setup.combat.affinityXpSnapshot();
        setup.combat.dispose();

        let outcome: CombatEndResult;
        if (battle.sandbox) {
            outcome = {
                message: result === 'won' ?
                    'Allies won the battleground test.' :
                    result === 'fled' ?
                        'Battleground test ended.' :
                        'Enemies won the battleground test.',
                leveled: false,
                unlockedEast: false,
                drops: [],
            };
        } else if (battle.missionTransport) {
            const settlement = session.settleTransportBattle(result, killsRef.current, affinityXp);
            outcome = {
                message: settlement?.wiped || settlement?.escortLost ?
                    'Mission failed.' :
                    settlement?.fled ?
                        'You fled the mission.' :
                        'Battle over.',
                leveled: Boolean(settlement?.leveled),
                unlockedEast: false,
                drops: [],
                xpRows: settlement?.xpRows && settlement.xpRows.length > 0 ? settlement.xpRows : undefined,
                affinityXpRows: settlement?.affinityXpRows && settlement.affinityXpRows.length > 0 ?
                    settlement.affinityXpRows :
                    undefined,
            };
        } else {
            const fighters = setup.allies.filter((ally) => !session.team.getCharacter(ally.id));
            outcome = session.finishCombat(result, {
                placeId: battle.placeId,
                fightId: battle.fightId,
                fight,
                returnPlaceId: battle.reprisalPlaceId,
                missionId: battle.missionId,
                kills: killsRef.current,
                fighters,
                participants: setup.allies,
                tracker: trackerRef.current,
                affinityXp,
            });
            if (battle.reprisalPlaceId && result === 'lost') {
                session.applyReprisalLoss(battle.reprisalPlaceId);
            }
        }

        onSessionMutated();
        setLog(outcome.message);
        const report = outcome.report ?? trackerRef.current.report();
        setEndState({
            result,
            outcome,
            report,
            summary: {
                title: COMBAT_OUTCOME_TITLE[result],
                win: result === 'won',
                message: outcome.message,
                goldGained: outcome.goldGained ?? 0,
                xpRows: outcome.xpRows ?? [],
                affinityXpRows: outcome.affinityXpRows ?? [],
                jobLevelUps: outcome.jobLevelUps ?? [],
                itemsGained: outcome.itemsGained ?? [],
            },
        });
    };

    const buildOrder = (opening: boolean): TurnQueueEntry[] => {
        const combat = setupRef.current?.combat;
        if (!combat) return [];
        const living = combat.allCombatants().filter((entry) => entry.character.stats.hp > 0);
        const bySpeed = (a: HybridCombatant, b: HybridCombatant) =>
            b.character.getStat('speed') - a.character.getStat('speed') ||
            a.character.id.localeCompare(b.character.id);

        if (opening) {
            const fastestAlly = living.filter((entry) => entry.side === 'left').sort(bySpeed)[0];
            const order = fastestAlly ?
                [fastestAlly, ...living.filter((entry) => entry !== fastestAlly).sort(bySpeed)] :
                [...living].sort(bySpeed);
            return order.map((entry) => ({ id: entry.character.id, enemy: entry.side === 'right' }));
        }
        return [...living]
            .sort(bySpeed)
            .map((entry) => ({ id: entry.character.id, enemy: entry.side === 'right' }));
    };

    const advance = () => {
        if (stepTimerRef.current !== null) {
            window.clearTimeout(stepTimerRef.current);
            stepTimerRef.current = null;
        }
        const combat = setupRef.current?.combat;
        if (!combat || settledRef.current) return;

        if (battle.missionTransport) {
            const escortDown = session.activeTransportPartyMembers().some(
                (member) => member.owner === 'escort' && member.character.stats.hp <= 0,
            );
            if (escortDown) {
                settle('lost');
                return;
            }
        }

        const winner = combat.winnerOrNull();
        if (winner) {
            settle(winner === 'left' ? 'won' : 'lost');
            return;
        }

        if (combat.hasPendingManual()) return;

        const isLiving = (id: string) => combat.allCombatants().some(
            (entry) => entry.character.id === id && entry.character.stats.hp > 0,
        );
        let next = orderRef.current.shift();
        while (next && !isLiving(next.id)) next = orderRef.current.shift();
        if (!next) {
            orderRef.current = buildOrder(roundRef.current === 0);
            roundRef.current += 1;
            next = orderRef.current.shift();
        }
        if (!next) {
            settle('lost');
            return;
        }

        setCurrentActorId(next.id);
        const preview: TurnQueueEntry[] = [{ id: next.id, enemy: next.enemy }, ...orderRef.current];
        while (preview.length < COMBAT_TURN_PREVIEW_LENGTH) {
            const round = buildOrder(false);
            if (round.length === 0) break;
            preview.push(...round);
        }
        upcomingRef.current = preview
            .filter((entry) => isLiving(entry.id))
            .slice(0, COMBAT_TURN_PREVIEW_LENGTH);

        const event = combat.resolveAction(next.id);
        if (!event) {
            setVersion((value) => value + 1);
            advance();
            return;
        }
        if (event.kind === 'manual') {
            setPrompt(event);
            setVersion((value) => value + 1);
            return;
        }

        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const scheduleAfter = (event: HybridAutoEvent | null) => {
        const ms = event ? actionDurationOf(event) : COMBAT_ANIMATION_TIMING.afterManualMs;
        if (event) {
            spawnEffect(event);
            setActing({ actorId: event.actorId, nonce: ++nonceRef.current });
        }
        stepTimerRef.current = window.setTimeout(() => {
            stepTimerRef.current = null;
            advance();
        }, ms);
    };

    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;
        advance();
        return () => {
            if (stepTimerRef.current !== null) {
                window.clearTimeout(stepTimerRef.current);
            }
        };
        // Boot once per mount; StrictMode double-mount is guarded by startedRef.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pickTarget = (targetId: string) => {
        const combat = setupRef.current?.combat;
        if (!combat) return;
        const event = combat.resolveManual(targetId);
        setPrompt(null);
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const pickSkill = (skillId: string, targetIds?: string | string[]) => {
        const combat = setupRef.current?.combat;
        if (!combat) return;
        const event = combat.resolveManualSkill(skillId, targetIds);
        setPrompt(null);
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const pickItem = (itemId: string, targetId: string) => {
        const combat = setupRef.current?.combat;
        if (!combat) return;
        const event = combat.resolveManualItem(itemId, targetId);
        if (!event) return;
        setPrompt(null);
        onSessionMutated();
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const flee = () => settle('fled');

    const removeEffect = useCallback((id: string) => {
        setEffects((previous) => previous.filter((effect) => effect.id !== id));
    }, []);

    const dismissEndModal = useCallback(() => {
        setEndState(null);
    }, []);

    const smallArena = setup ?
        setup.allies.length + setup.enemies.length <= SMALL_BATTLE_LIMIT :
        true;

    return {
        fight,
        setup,
        smallArena,
        round: Math.max(1, roundRef.current),
        prompt,
        currentActorId,
        upcoming: upcomingRef.current,
        acting,
        effects,
        hits,
        log,
        endState,
        pickTarget,
        pickSkill,
        pickItem,
        flee,
        removeEffect,
        removeHit,
        dismissEndModal,
    };
}
