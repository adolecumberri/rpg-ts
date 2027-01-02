import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Character } from '@rpg';
import { heldJobOf } from '@core';
import { createEffortRun, scorePartyEffort } from '@core/effort';
import type {
    EffortMission,
    EffortOutcome,
    EffortRun,
    EffortRunSnapshot,
} from '@core/effort';
import { Layout } from '../layout/Layout';
import { ActionBar } from '../actionBar/ActionBar';
import type { ActionBarCell } from '../actionBar/ActionBar';
import { UnitTile } from '../team/UnitTile';
import '../team/TeamRoster.css';
import { Bar } from '../../ui/bars';
import { Icon } from '../../ui/icons/Icon';
import { Panel } from '../../ui/panel';
import { Typography } from '../../ui/typography/Typography';
import { portraitUrlOfJob } from '../../constants/portraits';
import {
    EFFORT_MISSION_THEMES,
    EFFORT_POPUP_TTL_MS,
    EFFORT_STAT_META,
} from '../../constants/effort';
import type { EffortMissionTheme } from '../../constants/effort';
import './EffortMissionView.css';

type ClickPopup = {
    readonly id: number;
    readonly deltaPoints: number;
};

export type EffortMissionViewProps = {
    mission: EffortMission;
    participants: readonly Character[];
    /** Optional visual override; defaults to EFFORT_MISSION_THEMES[mission.type]. */
    theme?: Partial<EffortMissionTheme>;
    /** Top navbar title (defaults to mission.title). */
    topTitle?: string;
    /** Optional secondary cell shown in the bottom bar once the attempt finishes. */
    secondaryEndAction?: ActionBarCell;
    /** Whether the player can replay the attempt after resolution. */
    allowRetry?: boolean;
    /** Back button label when idle or finished. */
    backLabel?: string;
    /** Called when exiting the mission screen. */
    onExit: () => void;
    /** Fired once when the effort run succeeds. */
    onWin?: (outcome: EffortOutcome) => void;
    /** Fired once when the effort run fails. */
    onFail?: (outcome: EffortOutcome) => void;
};

/**
 * Reusable Effort mission screen built strictly from shared primitives:
 * Layout, ActionBar, Panel, UnitTile, Bar, Icon, and Typography.
 * Fits the 80u x 100u (320x400px) Container with zero vertical scroll.
 */
export function EffortMissionView({
    mission,
    participants,
    theme: themeOverride,
    topTitle,
    secondaryEndAction,
    allowRetry = false,
    backLabel = 'Salir',
    onExit,
    onWin,
    onFail,
}: EffortMissionViewProps) {
    const theme = useMemo<EffortMissionTheme>(
        () => ({ ...EFFORT_MISSION_THEMES[mission.type], ...(themeOverride ?? {}) }),
        [mission.type, themeOverride],
    );

    const partyScores = useMemo(
        () => scorePartyEffort(participants, mission.profile),
        [participants, mission.profile],
    );

    const scoreById = useMemo(
        () => new Map(partyScores.members.map((member) => [member.characterId, member.totalScore])),
        [partyScores],
    );

    const [selectedUnitId, setSelectedUnitId] = useState<string | null>(participants[0]?.id ?? null);
    const [outcome, setOutcome] = useState<EffortOutcome | null>(null);
    const [snapshot, setSnapshot] = useState<EffortRunSnapshot | null>(null);
    const [pushPulse, setPushPulse] = useState(false);
    const [popup, setPopup] = useState<ClickPopup | null>(null);

    const runRef = useRef<EffortRun | null>(null);
    const timerRef = useRef<number | null>(null);
    const popupIdRef = useRef(0);
    const onWinRef = useRef(onWin);
    const onFailRef = useRef(onFail);
    onWinRef.current = onWin;
    onFailRef.current = onFail;

    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const initRun = useCallback(() => {
        clearTimer();
        setOutcome(null);
        setPopup(null);
        const run = createEffortRun(mission, participants, {
            onWin: (result) => {
                clearTimer();
                setOutcome(result);
                onWinRef.current?.(result);
            },
            onFail: (result) => {
                clearTimer();
                setOutcome(result);
                onFailRef.current?.(result);
            },
        });
        runRef.current = run;
        setSnapshot(run.snapshot());
    }, [clearTimer, mission, participants]);

    useEffect(() => {
        initRun();
        return () => clearTimer();
    }, [initRun, clearTimer]);

    const startRun = useCallback(() => {
        const run = runRef.current;
        if (!run) return;
        clearTimer();
        setOutcome(null);
        const started = run.start();
        setSnapshot(started);
        timerRef.current = window.setInterval(() => {
            const current = runRef.current;
            if (!current) {
                clearTimer();
                return;
            }
            const next = current.advanceTick();
            setSnapshot(next);
            if (next.status !== 'running') {
                clearTimer();
            }
        }, mission.tickIntervalMs);
    }, [clearTimer, mission.tickIntervalMs]);

    const handleEffortClick = useCallback(() => {
        const run = runRef.current;
        if (!run) return;
        const result = run.registerClick();
        setSnapshot(result.snapshot);
        if (!result.applied) return;

        setPushPulse(true);
        window.setTimeout(() => setPushPulse(false), 90);

        if (result.deltaPoints > 0) {
            const nextId = popupIdRef.current + 1;
            popupIdRef.current = nextId;
            setPopup({ id: nextId, deltaPoints: result.deltaPoints });
        }
        if (result.snapshot.status !== 'running') {
            clearTimer();
        }
    }, [clearTimer]);

    useEffect(() => {
        if (!popup) return;
        const id = window.setTimeout(() => setPopup(null), EFFORT_POPUP_TTL_MS);
        return () => window.clearTimeout(id);
    }, [popup]);

    useEffect(() => {
        if (snapshot?.status !== 'running') return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.repeat) return;
            if (event.code === 'Space' || event.code === 'Enter') {
                event.preventDefault();
                handleEffortClick();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [snapshot?.status, handleEffortClick]);

    const status = snapshot?.status ?? 'idle';
    const stageTone = status === 'won' ? 'heal' : status === 'lost' ? 'danger' : 'default';

    let banner = '';
    let cells: ActionBarCell[] = [];
    let backConfig: { label: string; onClick: () => void } = {
        label: backLabel,
        onClick: () => {
            clearTimer();
            onExit();
        },
    };

    if (status === 'idle') {
        banner = `100 ticks (${mission.clicker.durationSec}s) · Objetivo ${mission.targetEffort}`;
        cells = [
            {
                id: 'start-effort',
                label: 'Empezar',
                sub: `${theme.actionLabel} (100 ticks)`,
                icon: { symbol: 'play_arrow', color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: startRun,
            },
        ];
    } else if (status === 'running' && snapshot) {
        const pctBonus = Math.round(snapshot.clickBonusRatio * 1000) / 10;
        const capped = snapshot.clicks >= mission.clicker.maxClicks;
        banner = `Tick ${snapshot.currentTick}/${snapshot.totalTicks} · ` +
            `Clicks ${snapshot.clicks}/${mission.clicker.maxClicks} (+${pctBonus}%)`;
        cells = [
            {
                id: 'effort-push-btn',
                label: theme.actionLabel,
                sub: capped ?
                    'Tope +20% alcanzado' :
                    `+${snapshot.clickBonusPoints} pts (+${pctBonus}%)`,
                icon: { symbol: theme.actionIcon, color: theme.accentColorVar },
                accent: theme.accent,
                wide: true,
                onClick: handleEffortClick,
            },
        ];
        backConfig = {
            label: 'Abortar',
            onClick: () => {
                clearTimer();
                initRun();
            },
        };
    } else {
        const won = status === 'won';
        banner = won ?
            `¡Victoria en tick ${snapshot?.currentTick ?? 0}!` :
            `Derrota · ${snapshot?.totalPoints ?? 0} / ${mission.targetEffort} pts`;
        cells = [];
        if (allowRetry) {
            cells.push({
                id: 'retry-effort',
                label: 'Reintentar',
                sub: 'Mismo equipo',
                icon: { symbol: 'replay', color: 'var(--gold)' },
                accent: 'gold',
                wide: !secondaryEndAction,
                onClick: initRun,
            });
        }
        if (secondaryEndAction) {
            cells.push(secondaryEndAction);
        }
        if (cells.length === 0) {
            cells.push({
                id: 'continue-effort',
                label: 'Continuar',
                icon: { symbol: 'check', color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: () => {
                    clearTimer();
                    onExit();
                },
            });
        }
    }

    const basePct = snapshot && mission.targetEffort > 0 ?
        Math.min(100, (snapshot.basePoints / mission.targetEffort) * 100) :
        0;
    const clickPct = snapshot && mission.targetEffort > 0 ?
        Math.min(Math.max(0, 100 - basePct), (snapshot.clickBonusPoints / mission.targetEffort) * 100) :
        0;

    const selectedMemberScore = partyScores.members.find((m) => m.characterId === selectedUnitId) ??
        partyScores.members[0];
    const selectedContribs = (selectedMemberScore?.contributions ?? [])
        .filter((item) => item.profileWeight > 0)
        .sort((a, b) => b.weightedScore - a.weightedScore);

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{topTitle ?? mission.title}</Typography>
                    <Icon source={{ symbol: theme.headerIcon, color: theme.accentColorVar }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={banner}
                    cells={cells}
                    back={backConfig}
                />
            }
        >
            {snapshot ? (
                <div className="effort-view-shell">
                    <Panel variant="modal" tone={stageTone} padding="xs" gap="xs">
                        <div className="effort-view-row">
                            <Typography variant="subtitle" color="accent" truncate>
                                {mission.title}
                            </Typography>
                            <Typography variant="caption" color="gold">
                                Lv.{mission.level}
                            </Typography>
                        </div>
                        <Typography variant="caption" size="sm" color="muted" className="effort-view-prompt">
                            {mission.description}
                        </Typography>

                        <div className="effort-view-crew-stage">
                            {participants.map((member) => {
                                const job = heldJobOf(member);
                                const score = scoreById.get(member.id) ?? 0;
                                return (
                                    <div
                                        key={member.id}
                                        className={[
                                            'effort-view-unit-wrap',
                                            pushPulse ? 'effort-view-unit-wrap--push' : '',
                                        ].filter(Boolean).join(' ')}
                                    >
                                        <UnitTile
                                            member={{
                                                id: member.id,
                                                name: member.name,
                                                portraitUrl: portraitUrlOfJob(job?.id),
                                                level: member.experience.level,
                                                fainted: member.stats.hp <= 0,
                                            }}
                                            selected={selectedUnitId === member.id}
                                            badge={`${Math.round(score)}`}
                                            badgeTone="picked"
                                            onSelect={() => setSelectedUnitId(member.id)}
                                        />
                                    </div>
                                );
                            })}

                            {popup ? (
                                <div className="effort-view-popups" aria-live="polite">
                                    <span key={popup.id} className="effort-view-popup">
                                        <Typography variant="value" color="gold">
                                            +{popup.deltaPoints.toFixed(2)}
                                        </Typography>
                                    </span>
                                </div>
                            ) : null}
                        </div>
                    </Panel>

                    <Panel variant="well" padding="sm" gap="xs">
                        <div className="effort-view-meter">
                            <div className="effort-view-row">
                                <Typography variant="caption" size="sm" color="muted">
                                    PROGRESO DE ESFUERZO
                                </Typography>
                                <Typography variant="value" size="sm" color="gold">
                                    {snapshot.totalPoints.toFixed(1)} / {snapshot.targetEffort.toFixed(1)}
                                </Typography>
                            </div>
                            <Bar
                                size="lg"
                                className="effort-view-bar"
                                segments={[
                                    {
                                        tone: theme.barTone === 'exp' ? 'physical' : theme.barTone,
                                        pct: basePct,
                                    },
                                    {
                                        tone: 'exp',
                                        pct: clickPct,
                                    },
                                ]}
                                label={`${Math.round(snapshot.progress * 100)}%`}
                            />
                        </div>

                        <div className="effort-view-meter">
                            <div className="effort-view-row">
                                <Typography variant="caption" size="xs" color="muted">
                                    TICKS ({snapshot.currentTick}/{snapshot.totalTicks})
                                </Typography>
                                <Typography variant="caption" size="xs" color="text">
                                    {snapshot.remainingSec.toFixed(1)}s
                                </Typography>
                            </div>
                            <Bar
                                size="sm"
                                className="effort-view-bar"
                                value={snapshot.currentTick}
                                max={snapshot.totalTicks}
                                tone="mana"
                            />
                        </div>
                    </Panel>

                    <Panel
                        variant="well"
                        padding="sm"
                        gap="xs"
                        className="effort-view-footer-panel"
                    >
                        <div className="effort-view-stats-grid">
                            <div className="effort-view-stat-box">
                                <Typography variant="caption" size="xs" color="muted">BASE EQUIPO</Typography>
                                <Typography variant="value" size="sm" color="text">
                                    {snapshot.basePoints.toFixed(1)} / {snapshot.partyPower.toFixed(1)}
                                </Typography>
                            </div>
                            <div className="effort-view-stat-box">
                                <Typography variant="caption" size="xs" color="muted">BONUS CLICKS</Typography>
                                <Typography variant="value" size="sm" color="gold">
                                    +{snapshot.clickBonusPoints.toFixed(1)} ({Math.round(snapshot.clickBonusRatio * 1000) / 10}%)
                                </Typography>
                            </div>
                        </div>

                        {selectedMemberScore ? (
                            <div className="effort-view-unit-chips">
                                <span className="effort-view-unit-chip">
                                    <Typography variant="caption" size="xs" color="accent">
                                        {selectedMemberScore.characterName}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="gold">
                                        {selectedMemberScore.totalScore.toFixed(1)}
                                    </Typography>
                                </span>
                                {selectedContribs.map((item) => (
                                    <span key={item.stat} className="effort-view-unit-chip">
                                        <Typography variant="caption" size="xs" color="muted">
                                            {EFFORT_STAT_META[item.stat].short}
                                        </Typography>
                                        <Typography variant="caption" size="xs" color="text">
                                            +{item.weightedScore.toFixed(1)}
                                        </Typography>
                                    </span>
                                ))}
                            </div>
                        ) : null}

                        {outcome ? (
                            <Panel
                                variant="dark"
                                tone={outcome.status === 'won' ? 'heal' : 'danger'}
                                padding="xs"
                                gap="xs"
                                role="status"
                            >
                                <div className="effort-view-row">
                                    <Typography
                                        variant="subtitle"
                                        size="sm"
                                        color={outcome.status === 'won' ? 'heal' : 'danger'}
                                    >
                                        {outcome.status === 'won' ? '¡ESFUERZO COMPLETADO!' : 'ESFUERZO FALLIDO'}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="muted">
                                        {`${outcome.ticksElapsed}/${outcome.totalTicks}t · ${outcome.clicks}c`}
                                    </Typography>
                                </div>
                                <Typography variant="caption" size="sm" color="text">
                                    {outcome.status === 'won' ? theme.winText : theme.failText}
                                </Typography>
                            </Panel>
                        ) : (
                            <Panel variant="dark" padding="xs" gap="xs">
                                <Typography variant="caption" size="sm" color="muted">
                                    {status === 'idle' ?
                                        'Pulsa "Empezar" abajo y clicka el botón (o Espacio) para empujar.' :
                                        `Pulsa "${theme.actionLabel}" en la botonera ` +
                                        `(${snapshot.clicks}/${mission.clicker.maxClicks} clicks).`}
                                </Typography>
                            </Panel>
                        )}
                    </Panel>
                </div>
            ) : null}
        </Layout>
    );
}
