import { useEffect, useRef, useState } from 'react';
import type { Character } from '@rpg';
import { BattleTracker, FIGHTS, buildHybridCombat, specOf, trackHybridEvent } from '@core';
import type {
    CombatEndResult,
    HybridAutoEvent,
    HybridCombatant,
    HybridManualEvent,
    HybridSetup,
} from '@core';
import { useGame } from '../../game/GameContext';
import { Battlefield } from '../../components/battle/Battlefield';
import { JrpgArena } from '../../components/battle/JrpgArena';
import { FloatingDamageLayer } from '../../components/battle/FloatingDamage';
import type { DamagePart, FloatingHit } from '../../components/battle/FloatingDamage';
import { TargetBar } from '../../components/chrome/TargetBar';
import { OptionsBar } from '../../components/chrome/OptionsBar';
import { selectionRulesOf } from '../../game/targeting';
import { SPRITES, spriteRoleOf, animationMsOf } from '../../assets/sprites';
import { ANIMATION_TIMING } from '../../assets/animationTiming';
import { effectAnimationFor } from '../../assets/effects';
import type { BattleEffect } from '../../assets/effects';
import { battleUnitOf } from '../../game/battleUnits';
import type { PendingBattle } from '../../components/dialogue/MessageBox';

/**
 * The real story battle screen. It receives the queued battle (fightId,
 * placeId, missionId), builds the fight on the hybrid engine with the
 * session's own characters (the team, the fight's allyIds and its
 * enemies), and runs it: automatic fighters resolve instantly, manual
 * fighters pause for a target pick, and the battle-end settlement goes
 * through session.finishCombat — so missions, XP, win flags, fainting
 * and the spectral boar rules all fire exactly like the engine tests.
 * A BattleTracker observes every event for the post-battle report.
 */
export function CombatScreen({ battle, onEnd }: { battle: PendingBattle; onEnd: () => void }) {
    const api = useGame();
    const session = api.session;
    const fight = FIGHTS[battle.fightId];

    const [version, setVersion] = useState(0);
    const [prompt, setPrompt] = useState<HybridManualEvent | null>(null);
    const [selected, setSelected] = useState<string[]>([]);
    const [hits, setHits] = useState<FloatingHit[]>([]);
    const [log, setLog] = useState<string>('');
    const [inspectedId, setInspectedId] = useState<string | null>(null);
    // The fighter acting right now (manual prompts and auto turns).
    const [currentActorId, setCurrentActorId] = useState<string | null>(null);

    const pageRef = useRef<HTMLDivElement | null>(null);
    const hitIdRef = useRef(0);
    const trackerRef = useRef(new BattleTracker());
    const killsRef = useRef<{ enemyId: string; killerId: string }[]>([]);
    const setupRef = useRef<HybridSetup | null>(null);
    const settledRef = useRef(false);

    // ---- floating numbers ---------------------------------------------
    const removeHit = (id: number) => setHits((prev) => prev.filter((hit) => hit.id !== id));

    const spawnFloating = (targetId: string, parts: DamagePart[], text?: 'evade' | 'miss') => {
        const page = pageRef.current;
        if (!page) return;
        const cell = document.querySelector(`[data-unit-id="${targetId}"]`);
        if (!cell) return;
        const rect = cell.getBoundingClientRect();
        setHits((prev) => [...prev, {
            id: ++hitIdRef.current,
            parts,
            text,
            x: rect.left - page.getBoundingClientRect().left + rect.width / 2,
            y: rect.top - page.getBoundingClientRect().top + 8,
        }].slice(-40));
    };

    const partsOf = (amount: number, byKind: HybridAutoEvent['damageByKind']): DamagePart[] => {
        const parts: DamagePart[] = [];
        if (byKind?.physical) parts.push({ element: 'physical', amount: Math.round(byKind.physical) });
        if (byKind?.magical) parts.push({ element: 'arcane', amount: Math.round(byKind.magical) });
        if (byKind?.true) parts.push({ element: 'true', amount: Math.round(byKind.true) });
        if (parts.length === 0) parts.push({ element: 'physical', amount: Math.round(amount) });
        return parts;
    };

    // ---- event projection ---------------------------------------------
    const handleAutoEvent = (event: HybridAutoEvent) => {
        trackHybridEvent(trackerRef.current, event);
        if (event.kills && event.kills.length > 0) {
            for (const kill of event.kills) {
                killsRef.current.push({ enemyId: kill.targetId, killerId: kill.killerId });
            }
        } else if (!event.targetAlive && event.targetId) {
            killsRef.current.push({ enemyId: event.targetId, killerId: event.actorId });
        }

        if (event.note === 'evaded') {
            spawnFloating(event.targetId, [], 'evade');
        } else if (event.note === 'missed') {
            spawnFloating(event.targetId, [], 'miss');
        } else if (event.effects && event.effects.length > 0) {
            for (const effect of event.effects) {
                if (effect.barrierAbsorbed && effect.barrierAbsorbed > 0) {
                    spawnFloating(effect.targetId, [{ element: 'barrier', amount: Math.round(effect.barrierAbsorbed) }]);
                }
                if (effect.heal > 0) {
                    spawnFloating(effect.targetId, [{ element: 'heal', amount: Math.round(effect.heal) }]);
                }
                if (effect.damage > 0) {
                    spawnFloating(effect.targetId, partsOf(effect.damage, effect.byKind));
                }
            }
        } else {
            if (event.barrierAbsorbed && event.barrierAbsorbed > 0) {
                spawnFloating(event.targetId, [{ element: 'barrier', amount: Math.round(event.barrierAbsorbed) }]);
            }
            if (event.heal && event.heal > 0) {
                spawnFloating(event.targetId, [{ element: 'heal', amount: Math.round(event.heal) }]);
            } else if (event.damage > 0) {
                spawnFloating(event.targetId, partsOf(event.damage, event.damageByKind));
            }
            if (event.reflect && event.reflect > 0) {
                spawnFloating(event.actorId, partsOf(event.reflect, event.reflectByKind));
            }
        }
    };

    // ---- engine setup --------------------------------------------------
    if (!setupRef.current && fight) {
        setupRef.current = buildHybridCombat(session, fight, {
            onAction: handleAutoEvent,
        });
    }
    const setup = setupRef.current;

    // ---- the end-of-fight modal ----------------------------------------
    // The battle does not hand control back until the player taps
    // Continue: the modal lists the xp rows, job level-ups, items and
    // gold the fight granted.
    const [endState, setEndState] = useState<{
        result: 'won' | 'lost' | 'fled';
        outcome: CombatEndResult;
    } | null>(null);

    // ---- the engine loop ----------------------------------------------
    const settle = (result: 'won' | 'lost' | 'fled') => {
        if (settledRef.current || !setup) return;
        settledRef.current = true;
        // Battle-scoped teardown first: statuses are cleared (persistent
        // ones stay) and disarmed weapons are restored before the world
        // updates. Idempotent, so finishCombat's safety net is cheap.
        setup.combat.dispose();
        const fighters = setup.allies.filter((ally) => !session.team.getCharacter(ally.id));
        const outcome = session.finishCombat(result, {
            placeId: battle.placeId,
            fightId: battle.fightId,
            missionId: battle.missionId,
            kills: killsRef.current,
            fighters,
            participants: setup.allies,
            tracker: trackerRef.current,
        });
        // The party rests after every fight (any outcome): hp returns to
        // full and mana drains back to zero — the next fight's start
        // refills it to MANA.startOfBattle.
        for (const member of session.team.getAll()) {
            member.stats.hp = member.stats.totalHp;
            member.stats.isAlive = 1;
            member.stats.mana = 0;
        }
        setLog(outcome.message);
        // The modal takes over; Continue hands control back to the
        // router (the mission beat queue and the story engine already
        // advanced inside finishCombat).
        setEndState({ result, outcome });
    };

    // ---- the round scheduler (Pokémon-style) --------------------------
    // The battle advances ONE action at a time: the turn queue holds the
    // round's living fighters; round 1 opens with ONLY the player's
    // fastest character (the enemies and the rest of the party follow in
    // speed order), and every later round is pure speed order. Every
    // action (player or automatic) resolves alone, its animation plays
    // and the next actor waits for it. The .jrpg-turn-order-strip shows
    // the queue, current first.
    const AFTER_MANUAL_MS = 850;

    const orderRef = useRef<{ id: string; enemy: boolean }[]>([]);
    // The full turn preview the strip shows: the current fighter, the
    // rest of the round, and the following rounds up to 10 entries.
    const upcomingRef = useRef<{ id: string; enemy: boolean }[]>([]);
    const stepTimerRef = useRef<number | null>(null);
    // The round counter: round 1 opens with the player's fastest
    // character only; the following rounds follow pure speed.
    const roundRef = useRef(0);
    // React.StrictMode double-invokes the mount effect in dev: the
    // scheduler must boot exactly once, or the second run would resolve
    // the enemy's action before the first prompt is even shown.
    const startedRef = useRef(false);

    const buildOrder = (opening: boolean) => {
        const combat = setupRef.current?.combat;
        if (!combat) return [];
        const living = combat.allCombatants()
            .filter((entry) => entry.character.stats.hp > 0);
        const bySpeed = (a: HybridCombatant, b: HybridCombatant) =>
            b.character.getStat('speed') - a.character.getStat('speed') ||
            a.character.id.localeCompare(b.character.id);
        // Round 1: ONLY the player's fastest character opens the fight;
        // the enemies and the rest of the party follow in speed order.
        // Every later round is pure speed order.
        if (opening) {
            const fastestAlly = living
                .filter((entry) => entry.side === 'left')
                .sort(bySpeed)[0];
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

        const winner = combat.isOver();
        if (winner) {
            settle(winner === 'left' ? 'won' : 'lost');
            return;
        }

        // Never step past a prompt waiting for the player: the next
        // action only resolves after the manual answer (or the fight
        // ends). Guards against double-boots and stray timers.
        if (combat.hasPendingManual()) return;

        // The next living fighter; when the round is exhausted it is
        // rebuilt (speeds may have changed: Fast Draw, Haste, Rage...).
        const living = (id: string) => combat.allCombatants().some(
            (entry) => entry.character.id === id && entry.character.stats.hp > 0);
        let next = orderRef.current.shift();
        while (next && !living(next.id)) next = orderRef.current.shift();
        if (!next) {
            // A fresh round: round 1 belongs to the player's fastest
            // character alone, every later round is speed order.
            orderRef.current = buildOrder(roundRef.current === 0);
            roundRef.current += 1;
            next = orderRef.current.shift();
        }
        if (!next) {
            settle('lost');
            return;
        }

        setCurrentActorId(next.id);
        // The strip's preview: the current fighter, the rest of this
        // round, then the coming rounds (by speed) up to 10 entries.
        const preview: { id: string; enemy: boolean }[] = [{ id: next.id, enemy: next.enemy }];
        preview.push(...orderRef.current);
        while (preview.length < 10) {
            const round = buildOrder(false);
            if (round.length === 0) break;
            preview.push(...round);
        }
        upcomingRef.current = preview.filter((entry) => living(entry.id)).slice(0, 10);

        const event = combat.resolveAction(next.id);
        if (!event) {
            // Fainted or otherwise skipped: step straight to the next.
            setVersion((value) => value + 1);
            advance();
            return;
        }
        if (event.kind === 'manual') {
            setPrompt(event);
            setSelected([]);
            setVersion((value) => value + 1);
            return;
        }
        // The automatic action resolved (the observer projected it):
        // its animation plays and the battle WAITS for it, then the
        // next actor steps up.
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    // The battle boots exactly once (StrictMode double-invokes effects):
    // advance is stable enough for the mount-only boot.
    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;
        advance();
        return () => {
            if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---- the action animations ----------------------------------------
    // One resolved action plays the actor's attack pose plus the damage
    // effect over the target (physical slash / magical blast, stretched
    // to the skill's custom time). The next action waits for them.
    const effectIdRef = useRef(0);
    const [effects, setEffects] = useState<BattleEffect[]>([]);
    const [acting, setActing] = useState<{ actorId: string; nonce: number } | null>(null);
    const nonceRef = useRef(0);

    const actorOf = (actorId: string): Character | undefined => {
        const current = setupRef.current;
        return current ?
            current.allies.concat(current.enemies).find((entry) => entry.id === actorId) :
            undefined;
    };

    const actionDurationOf = (event: HybridAutoEvent): number => {
        const actor = actorOf(event.actorId);
        const role = actor ? SPRITES[spriteRoleOf(actor) ?? 'warrior'] : SPRITES.warrior;
        // The attack pose is optional (the new archer/warrior art has no
        // attack sheet): without it only the hit effect paces the turn.
        const poseMs = role.attack ? animationMsOf(role.attack) : 0;
        const spec = event.skillId ? specOf(event.skillId) : undefined;
        const kind = event.damageByKind?.magical ? 'magical' : 'physical';
        const effectMs = event.damage > 0 || (event.heal ?? 0) > 0 ?
            animationMsOf(effectAnimationFor(spec, kind)) :
            0;
        // The battle waits for the longer of the pose and the effect,
        // clamped so a slow sheet can never stall the fight.
        return Math.min(
            ANIMATION_TIMING.maxActionWaitMs,
            Math.max(ANIMATION_TIMING.minActionWaitMs, Math.max(poseMs, effectMs)),
        );
    };

    const spawnEffect = (event: HybridAutoEvent) => {
        const spec = event.skillId ? specOf(event.skillId) : undefined;
        if (event.damage <= 0 && (event.heal ?? 0) <= 0) return;
        const kind = event.damageByKind?.magical ? 'magical' : 'physical';
        const targetId = event.targetIds?.[0] ?? event.targetId ?? event.actorId;
        setEffects((prev) => [...prev, {
            id: `fx_${++effectIdRef.current}`,
            targetId,
            animation: effectAnimationFor(spec, kind),
        }]);
    };

    const scheduleAfter = (event: HybridAutoEvent | null) => {
        const ms = event ? actionDurationOf(event) : AFTER_MANUAL_MS;
        if (event) {
            spawnEffect(event);
            setActing({ actorId: event.actorId, nonce: ++nonceRef.current });
        }
        stepTimerRef.current = window.setTimeout(() => {
            stepTimerRef.current = null;
            advance();
        }, ms);
    };

    const pickTarget = (targetId: string) => {
        const combat = setupRef.current?.combat;
        if (!combat) return;
        const event = combat.resolveManual(targetId);
        setPrompt(null);
        setInspectedId(null);
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const pickSkill = (skillId: string, targetIds?: string | string[]) => {
        const combat = setupRef.current?.combat;
        if (!combat) return;
        const event = combat.resolveManualSkill(skillId, targetIds);
        setPrompt(null);
        setInspectedId(null);
        setVersion((value) => value + 1);
        scheduleAfter(event);
    };

    const flee = () => settle('fled');

    // ---- presentation --------------------------------------------------
    if (!fight || !setup) {
        return (
            <div className="action-bar-demo pixel-font">
                <div className="action-bar-demo-content">
                    <div className="pixel-panel">
                        <div className="pixel-title">⚔ Combate</div>
                        <div className="pixel-caption" style={{ marginBottom: 'var(--s2)' }}>
                            Unknown fight: {battle.fightId}.
                        </div>
                    </div>
                </div>
                <OptionsBar
                    options={[]}
                    back={{ label: 'Atrás', onClick: onEnd }}
                />
            </div>
        );
    }

    // The battlefield snapshots (battleUnitOf: sprite, row, hp, level).
    const unitOf = battleUnitOf;

    const actor = prompt ? setup.allies.find((ally) => ally.id === prompt.actorId) : undefined;
    const promptTargets = prompt ? prompt.targets.map((id) => {
        const enemy = setup.enemies.find((entry) => entry.id === id);
        return { id, label: enemy ? enemy.name : id };
    }) : [];

    // Small battles get the JRPG pseudo-3D arena (the design-stitch
    // reference); the card layout stays for the big tick battles.
    const small = setup.allies.length + setup.enemies.length <= 10;

    void version;

    // The end-of-fight modal: the battle holds until Continue. Victory
    // lists the xp rows (per character), job level-ups, items and gold;
    // defeat and retreat show just the message.
    const endModal = endState ? (() => {
        const { result, outcome } = endState;
        const title = result === 'won' ? 'VICTORY!' : result === 'lost' ? 'DEFEAT' : 'RETREAT';
        return (
            <div className="fight-overlay fight-end-overlay">
                <div className="pixel-panel fight-end-modal">
                    <div className={`fight-end-title${result === 'won' ? ' fight-end-title--win' : ''}`}>
                        {title}
                    </div>
                    {outcome.xpRows && outcome.xpRows.length > 0 ? (
                        <div className="fight-end-section">
                            {outcome.xpRows.map((row) => (
                                <div key={row.name} className="fight-end-row">
                                    <span className="fight-end-row-name">{row.name}</span>
                                    <span className="fight-end-row-value">
                                        +{row.gained} XP
                                        {row.levels > 0 ? ' · level up!' : ''}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    {outcome.jobLevelUps && outcome.jobLevelUps.length > 0 ? (
                        <div className="fight-end-section">
                            {outcome.jobLevelUps.map((name) => (
                                <div key={name} className="fight-end-row fight-end-row--gold">
                                    <span className="fight-end-row-name">✦ {name}</span>
                                    <span className="fight-end-row-value">level up available</span>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    {outcome.itemsGained && outcome.itemsGained.length > 0 ? (
                        <div className="fight-end-section">
                            {outcome.itemsGained.map((item) => (
                                <div key={item.name} className="fight-end-row">
                                    <span className="fight-end-row-name">{item.name}</span>
                                    <span className="fight-end-row-value">×{item.quantity}</span>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    {outcome.goldGained ? (
                        <div className="fight-end-row fight-end-row--gold">
                            <span className="fight-end-row-name">Gold</span>
                            <span className="fight-end-row-value">+{outcome.goldGained} G</span>
                        </div>
                    ) : null}
                    <div className="fight-end-message">{outcome.message}</div>
                    <button
                        type="button"
                        className="pixel-btn pixel-btn--primary"
                        onClick={() => {
                            setEndState(null);
                            onEnd();
                        }}
                    >
                        Continue
                    </button>
                </div>
            </div>
        );
    })() : null;

    if (small) {
        return (
            <div className="jrpg-fight pixel-font" ref={pageRef} style={{ position: 'relative' }}>
                <FloatingDamageLayer hits={hits} onDone={removeHit} />
                <JrpgArena
                    allies={setup.allies}
                    enemies={setup.enemies}
                    activeId={prompt?.actorId ?? currentActorId ?? undefined}
                    manualTurn={Boolean(prompt)}
                    order={upcomingRef.current}
                    inspectedId={inspectedId ?? undefined}
                    skillIds={prompt?.skills}
                    targets={promptTargets}
                    effects={effects}
                    onEffectDone={(id) => setEffects((prev) => prev.filter((effect) => effect.id !== id))}
                    acting={acting}
                    onTarget={pickTarget}
                    onInspect={(id) => setInspectedId(id)}
                    onSkill={pickSkill}
                    onFlee={flee}
                />
                {log ? <div className="newui-toast">{log}</div> : null}
                {endModal}
            </div>
        );
    }

    return (
        <div className="fight-page pixel-font" ref={pageRef} style={{ position: 'relative' }}>
            <FloatingDamageLayer hits={hits} onDone={removeHit} />
            <div className="pixel-panel">
                <div className="pixel-title">⚔ {fight.id} · {fight.mode ?? 'turn'}</div>
                <div className="pixel-caption" style={{ marginBottom: 4 }}>
                    {battle.placeId} · mission {battle.missionId || '—'}
                </div>
                {prompt && actor ? (
                    <div className="pixel-label" style={{ color: 'var(--accent)', marginBottom: 4 }}>
                        ▶ {actor.name} is up — pick a target.
                    </div>
                ) : (
                    <div className="pixel-caption" style={{ marginBottom: 4 }}>
                        The battle rages on…
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0 }}>
                <Battlefield
                    units={setup.enemies.map((character) => unitOf(character))}
                    shrink
                    side="left"
                />
                <Battlefield
                    units={setup.allies.map((character) => unitOf(character))}
                    shrink
                    side="right"
                />
            </div>

            {prompt ? (
                <TargetBar
                    targets={promptTargets}
                    rules={selectionRulesOf({ targeting: 'ENEMY', count: 1, poolSize: promptTargets.length })}
                    selection={selected}
                    onToggle={(id) => setSelected([id])}
                    onAccept={() => {
                        if (selected[0]) pickTarget(selected[0]);
                    }}
                    onCancel={() => setSelected([])}
                />
            ) : (
                <OptionsBar
                    size="lg"
                    options={[{
                        id: 'flee',
                        label: 'Huir',
                        icon: { symbol: 'directions_run', color: 'var(--accent)' },
                        tone: 'danger',
                        onClick: flee,
                    }]}
                />
            )}

            {log ? <div className="newui-toast">{log}</div> : null}
            {endModal}
        </div>
    );
}
