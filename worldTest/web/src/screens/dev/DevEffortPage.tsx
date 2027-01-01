import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Character } from '@rpg';
import {
    DEFAULT_TEST_VARIANCE_PERCENT,
    ITEMS,
    JOBS_ID,
    applyGrowthLevels,
    applyJobBonuses,
    characterGenerator,
    clampLevel,
    heldJobOf,
    jobById,
    removeJobBonuses,
} from '@core';
import type { JobsId, Level } from '@core';
import {
    ALL_EFFORT_PROFILES,
    EFFORT_STAT_KEYS,
    createEffortMission,
    createEffortRun,
    evaluateEffortAttempt,
    expectedJobLevelFor,
} from '@core/effort';
import type {
    EffortDifficultyId,
    EffortMission,
    EffortOutcome,
    EffortRun,
    EffortRunSnapshot,
    EffortTypeId,
} from '@core/effort';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Bar } from '../../ui/bars';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useNavigation } from '../../router/NavigationProvider';
import { portraitUrlOfJob } from '../../constants/portraits';
import {
    EFFORT_ARCHETYPE_JOBS,
    EFFORT_DEFAULT_DIFFICULTY,
    EFFORT_DEFAULT_LEVEL,
    EFFORT_DEFAULT_SLOTS,
    EFFORT_DEFAULT_TYPE,
    EFFORT_DEV_STEP,
    EFFORT_DIFFICULTY_OPTIONS,
    EFFORT_LEVEL_PRESETS,
    EFFORT_MISSION_THEMES,
    EFFORT_POPUP_TTL_MS,
    EFFORT_SLOT_PRESETS,
    EFFORT_STAT_META,
    EFFORT_TEAM_PRESETS,
    EFFORT_TEAM_PRESET_ID,
} from '../../constants/effort';
import type { EffortDevStep, EffortTeamPresetId } from '../../constants/effort';
import './DevEffortPage.css';

const STEP_LABELS: ReadonlyArray<{ readonly id: EffortDevStep; readonly label: string }> = [
    { id: EFFORT_DEV_STEP.TYPE, label: '1.Tipo' },
    { id: EFFORT_DEV_STEP.LEVEL, label: '2.Nivel' },
    { id: EFFORT_DEV_STEP.TEAM, label: '3.Equipo' },
    { id: EFFORT_DEV_STEP.MISSION, label: '4.Misión' },
];

type ClickPopup = {
    readonly id: number;
    readonly deltaPoints: number;
};

function specialistGearFor(jobId: JobsId) {
    switch (jobId) {
    case JOBS_ID.MAGE_JOB:
        return { hand: ITEMS.arcane_staff, armor: ITEMS.mage_robe, accessories: [ITEMS.swift_ring] };
    case JOBS_ID.PIRATE_JOB:
        return { hand: ITEMS.knife, armor: ITEMS.leather_armor, accessories: [ITEMS.swift_ring] };
    case JOBS_ID.ARCHER_JOB:
        return { hand: ITEMS.longbow, armor: ITEMS.leather_armor, accessories: [ITEMS.swift_ring] };
    default:
        return { hand: ITEMS.sword, secondHand: ITEMS.shield, armor: ITEMS.iron_chestplate };
    }
}

function buildHybridMember(
    id: string,
    name: string,
    startJobId: JobsId,
    finalJobId: JobsId,
    level: Level,
    jobLevel: number,
): Character {
    const startJob = jobById(startJobId);
    const finalJob = jobById(finalJobId);
    if (!startJob || !finalJob) {
        return characterGenerator({
            job: finalJob ?? startJob,
            level,
            id,
            name,
            jobLevel,
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        });
    }

    const totalLevelUps = Math.max(0, level - 1);
    const firstHalf = Math.floor(totalLevelUps / 2);
    const secondHalf = totalLevelUps - firstHalf;

    const hero = characterGenerator({
        job: startJob,
        level: 1,
        id,
        name,
        jobLevel: 1,
        variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
        handicapPercent: 0,
    });
    if (firstHalf > 0) {
        applyGrowthLevels(hero, firstHalf);
        hero.experience.level += firstHalf;
    }
    removeJobBonuses(hero, startJob, 1);
    hero.jobId = finalJob.id;
    applyJobBonuses(hero, finalJob, jobLevel);
    if (secondHalf > 0) {
        applyGrowthLevels(hero, secondHalf);
        hero.experience.level += secondHalf;
    }
    return hero;
}

/**
 * Generates a deterministic pre-selected test squad for the chosen Effort type,
 * mission level, participant count, and preset archetype.
 */
function buildPresetSquad(
    presetId: EffortTeamPresetId,
    effortType: EffortTypeId,
    missionLevel: Level,
    slots: number,
): Character[] {
    const jobs = EFFORT_ARCHETYPE_JOBS[effortType];
    const expectedJobLv = expectedJobLevelFor(missionLevel);
    const members: Character[] = [];

    for (let index = 0; index < slots; index += 1) {
        const suffix = slots > 1 ? ` ${index + 1}` : '';
        const id = `${presetId}_${effortType}_${missionLevel}_${index}`;

        if (presetId === EFFORT_TEAM_PRESET_ID.SPECIALIST) {
            const job = jobById(jobs.primary);
            const gear = specialistGearFor(jobs.primary);
            members.push(characterGenerator({
                job,
                level: missionLevel,
                jobLevel: expectedJobLv,
                id,
                name: `${job?.title ?? 'Hero'}${suffix}`,
                ...gear,
                variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
                handicapPercent: 0,
            }));
            continue;
        }

        if (presetId === EFFORT_TEAM_PRESET_ID.HYBRID) {
            const finalJob = jobById(jobs.primary);
            members.push(buildHybridMember(
                id,
                `Híbrido ${finalJob?.title ?? ''}${suffix}`.trim(),
                jobs.alternate,
                jobs.primary,
                missionLevel,
                expectedJobLv,
            ));
            continue;
        }

        if (presetId === EFFORT_TEAM_PRESET_ID.CLUTCH) {
            // Slightly under-leveled alternate/primary specialist -> sits right in the +20% clicker band.
            const clutchLevel = clampLevel(Math.max(1, Math.round(missionLevel * 0.72)));
            const clutchJobLv = Math.max(1, expectedJobLv - 2);
            const job = jobById(jobs.alternate);
            members.push(characterGenerator({
                job,
                level: clutchLevel,
                jobLevel: clutchJobLv,
                id,
                name: `${job?.title ?? 'Scout'}${suffix}`,
                variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
                handicapPercent: 0,
            }));
            continue;
        }

        const wrongJob = jobById(jobs.mismatched);
        members.push(characterGenerator({
            job: wrongJob,
            level: missionLevel,
            jobLevel: expectedJobLv,
            id,
            name: `${wrongJob?.title ?? 'Unit'}${suffix}`,
            variancePercent: DEFAULT_TEST_VARIANCE_PERCENT,
            handicapPercent: 0,
        }));
    }

    return members;
}

function diagnosticOf(passesWithoutClicks: boolean, winnableWithClicks: boolean): {
    label: string;
    color: 'heal' | 'gold' | 'danger';
} {
    if (passesWithoutClicks) return { label: 'Pasa sin clicks', color: 'heal' };
    if (winnableWithClicks) return { label: 'Zona Clicker (+20%)', color: 'gold' };
    return { label: 'No llega ni con clicks', color: 'danger' };
}

/**
 * `/dev/effort`: Interactive wizard & prototype screen for Effort missions.
 * Step 1: Select Effort Type -> Step 2: Select Level/Slots/Difficulty ->
 * Step 3: Pick Preselected Team -> Step 4: Live 100-tick Mission with click button in bottom ActionBar.
 */
export function DevEffortPage() {
    const { navigate } = useNavigation();

    const [step, setStep] = useState<EffortDevStep>(EFFORT_DEV_STEP.TYPE);
    const [effortType, setEffortType] = useState<EffortTypeId>(EFFORT_DEFAULT_TYPE);
    const [level, setLevel] = useState<Level>(EFFORT_DEFAULT_LEVEL);
    const [slots, setSlots] = useState<number>(EFFORT_DEFAULT_SLOTS);
    const [difficulty, setDifficulty] = useState<EffortDifficultyId>(EFFORT_DEFAULT_DIFFICULTY);
    const [selectedPreset, setSelectedPreset] = useState<EffortTeamPresetId>(EFFORT_TEAM_PRESET_ID.CLUTCH);

    const [outcome, setOutcome] = useState<EffortOutcome | null>(null);
    const [snapshot, setSnapshot] = useState<EffortRunSnapshot | null>(null);
    const [pushPulse, setPushPulse] = useState(false);
    const [popup, setPopup] = useState<ClickPopup | null>(null);

    const runRef = useRef<EffortRun | null>(null);
    const timerRef = useRef<number | null>(null);
    const popupIdRef = useRef(0);

    const theme = EFFORT_MISSION_THEMES[effortType];

    const mission: EffortMission = useMemo(() => createEffortMission({
        id: `dev_effort_${effortType}_${level}_${slots}_${difficulty}`,
        title: theme.scenarioTitle,
        description: theme.scenarioPrompt,
        type: effortType,
        level,
        maxParticipants: slots,
        difficulty,
    }), [effortType, level, slots, difficulty, theme.scenarioTitle, theme.scenarioPrompt]);

    const presetOptions = useMemo(() => EFFORT_TEAM_PRESETS.map((meta) => {
        const squad = buildPresetSquad(meta.id, effortType, level, slots);
        const evaluation = evaluateEffortAttempt(mission, squad, 0);
        return { meta, squad, evaluation };
    }), [effortType, level, slots, mission]);

    const activePreset = presetOptions.find((entry) => entry.meta.id === selectedPreset) ?? presetOptions[0];

    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const prepareRun = useCallback(() => {
        clearTimer();
        setOutcome(null);
        setPopup(null);
        const run = createEffortRun(mission, activePreset.squad, {
            onWin: (result) => {
                clearTimer();
                setOutcome(result);
            },
            onFail: (result) => {
                clearTimer();
                setOutcome(result);
            },
        });
        runRef.current = run;
        setSnapshot(run.snapshot());
    }, [clearTimer, mission, activePreset.squad]);

    const launchMissionScreen = () => {
        prepareRun();
        setStep(EFFORT_DEV_STEP.MISSION);
    };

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
        window.setTimeout(() => setPushPulse(false), 100);

        if (result.deltaPoints > 0) {
            const nextId = popupIdRef.current + 1;
            popupIdRef.current = nextId;
            setPopup({ id: nextId, deltaPoints: result.deltaPoints });
        }
        if (result.snapshot.status !== 'running') {
            clearTimer();
        }
    }, [clearTimer]);

    // Auto-clear floating click popup after animation finishes.
    useEffect(() => {
        if (!popup) return;
        const id = window.setTimeout(() => setPopup(null), EFFORT_POPUP_TTL_MS);
        return () => window.clearTimeout(id);
    }, [popup]);

    // Cleanup timer on unmount or leaving mission step.
    useEffect(() => () => clearTimer(), [clearTimer]);

    // Keyboard convenience (Space/Enter) while the effort run is active.
    useEffect(() => {
        if (step !== EFFORT_DEV_STEP.MISSION || snapshot?.status !== 'running') return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.repeat) return;
            if (event.code === 'Space' || event.code === 'Enter') {
                event.preventDefault();
                handleEffortClick();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [step, snapshot?.status, handleEffortClick]);

    const adjustLevel = (delta: number) => {
        setLevel((prev) => clampLevel(prev + delta));
    };

    const stepIndex = STEP_LABELS.findIndex((entry) => entry.id === step);

    // ── Bottom ActionBar configuration per step ─────────────────────────────
    let banner = '';
    let cells: ActionBarCell[] = [];
    let backConfig: { label: string; onClick: () => void } = {
        label: 'Dev',
        onClick: () => navigate({ name: 'dev' }),
    };

    if (step === EFFORT_DEV_STEP.TYPE) {
        banner = `${mission.profile.title} · ${theme.scenarioTitle}`;
        cells = [
            {
                id: 'next-level',
                label: 'Elegir Nivel',
                sub: `Actual: Lv.${level}`,
                icon: { symbol: 'arrow_forward', color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: () => setStep(EFFORT_DEV_STEP.LEVEL),
            },
        ];
        backConfig = { label: 'Dev', onClick: () => navigate({ name: 'dev' }) };
    } else if (step === EFFORT_DEV_STEP.LEVEL) {
        banner = `Lv.${level} · ${slots} slot${slots > 1 ? 's' : ''} · Target ${mission.targetEffort}`;
        cells = [
            {
                id: 'next-team',
                label: 'Elegir Equipo',
                sub: '4 equipos preset',
                icon: { symbol: 'groups', color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: () => setStep(EFFORT_DEV_STEP.TEAM),
            },
        ];
        backConfig = { label: 'Tipo', onClick: () => setStep(EFFORT_DEV_STEP.TYPE) };
    } else if (step === EFFORT_DEV_STEP.TEAM) {
        banner = `${activePreset.meta.title} · Poder ${activePreset.evaluation.party.totalScore} / ${mission.targetEffort}`;
        cells = [
            {
                id: 'launch-mission',
                label: 'Lanzar Misión',
                sub: theme.scenarioTitle,
                icon: { symbol: theme.actionIcon, color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: launchMissionScreen,
            },
        ];
        backConfig = { label: 'Nivel', onClick: () => setStep(EFFORT_DEV_STEP.LEVEL) };
    } else {
        const snap = snapshot;
        const status = snap?.status ?? 'idle';

        if (status === 'idle') {
            banner = `100 ticks (${mission.clicker.durationSec}s) · Objetivo ${mission.targetEffort}`;
            cells = [
                {
                    id: 'start-effort',
                    label: 'Empezar Esfuerzo',
                    sub: `${theme.actionLabel} en la botonera`,
                    icon: { symbol: 'play_arrow', color: 'var(--gold)' },
                    accent: 'gold',
                    wide: true,
                    onClick: startRun,
                },
            ];
            backConfig = {
                label: 'Equipo',
                onClick: () => {
                    clearTimer();
                    setStep(EFFORT_DEV_STEP.TEAM);
                },
            };
        } else if (status === 'running' && snap) {
            const pctBonus = Math.round(snap.clickBonusRatio * 1000) / 10;
            const capped = snap.clicks >= mission.clicker.maxClicks;
            banner = `Tick ${snap.currentTick}/${snap.totalTicks} · Clicks ${snap.clicks}/${mission.clicker.maxClicks} (+${pctBonus}%)`;
            cells = [
                {
                    id: 'effort-push-btn',
                    label: theme.actionLabel,
                    sub: capped ?
                        'Tope +20% alcanzado' :
                        `+${snap.clickBonusPoints} pts (+${pctBonus}%)`,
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
                    prepareRun();
                },
            };
        } else {
            const won = status === 'won';
            banner = won ?
                `¡Victoria en tick ${snap?.currentTick ?? 0}!` :
                `Derrota · ${snap?.totalPoints ?? 0} / ${mission.targetEffort} pts`;
            cells = [
                {
                    id: 'retry-effort',
                    label: 'Reintentar',
                    sub: 'Mismo equipo',
                    icon: { symbol: 'replay', color: 'var(--gold)' },
                    accent: 'gold',
                    onClick: () => {
                        prepareRun();
                    },
                },
                {
                    id: 'change-team',
                    label: 'Equipo',
                    sub: 'Cambiar preset',
                    icon: { symbol: 'groups', color: 'var(--accent)' },
                    onClick: () => {
                        clearTimer();
                        setStep(EFFORT_DEV_STEP.TEAM);
                    },
                },
            ];
            backConfig = {
                label: 'Tipo',
                onClick: () => {
                    clearTimer();
                    setStep(EFFORT_DEV_STEP.TYPE);
                },
            };
        }
    }

    const basePct = snapshot && mission.targetEffort > 0 ?
        Math.min(100, (snapshot.basePoints / mission.targetEffort) * 100) :
        0;
    const clickPct = snapshot && mission.targetEffort > 0 ?
        Math.min(Math.max(0, 100 - basePct), (snapshot.clickBonusPoints / mission.targetEffort) * 100) :
        0;

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Effort Sandbox</Typography>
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
            <div className="dev-effort-shell">
                <div className="dev-effort-steps" aria-label="Pasos de configuración">
                    {STEP_LABELS.map((entry, index) => {
                        const cls = [
                            'dev-effort-step',
                            index === stepIndex ? 'dev-effort-step--active' : '',
                            index < stepIndex ? 'dev-effort-step--done' : '',
                        ].filter(Boolean).join(' ');
                        return (
                            <span key={entry.id} className={cls}>
                                <Typography
                                    variant="caption"
                                    size="xs"
                                    color={index === stepIndex ? 'gold' : index < stepIndex ? 'heal' : 'muted'}
                                >
                                    {entry.label}
                                </Typography>
                            </span>
                        );
                    })}
                </div>

                {/* ── STEP 1: Select Effort Type ─────────────────────────── */}
                {step === EFFORT_DEV_STEP.TYPE ? (
                    <div className="dev-effort-list">
                        {ALL_EFFORT_PROFILES.map((profile) => {
                            const cardTheme = EFFORT_MISSION_THEMES[profile.id];
                            const selected = profile.id === effortType;
                            const activeWeights = EFFORT_STAT_KEYS
                                .filter((stat) => profile.statWeights[stat] > 0)
                                .sort((a, b) => profile.statWeights[b] - profile.statWeights[a]);

                            return (
                                <button
                                    key={profile.id}
                                    type="button"
                                    className={`dev-effort-card${selected ? ' dev-effort-card--selected' : ''}`}
                                    onClick={() => setEffortType(profile.id)}
                                >
                                    <div className="dev-effort-card-head">
                                        <span className="dev-effort-card-icon" aria-hidden="true">
                                            <Icon
                                                source={{ symbol: cardTheme.headerIcon, color: cardTheme.accentColorVar }}
                                                size="m"
                                            />
                                        </span>
                                        <span className="dev-effort-card-title">
                                            <Typography variant="subtitle" color="accent" truncate>
                                                {cardTheme.scenarioTitle}
                                            </Typography>
                                            <Typography variant="caption" color="muted" truncate>
                                                {profile.title}
                                            </Typography>
                                        </span>
                                        {selected ? (
                                            <Icon source={{ symbol: 'check_circle', color: 'var(--gold)' }} size="s" />
                                        ) : null}
                                    </div>
                                    <Typography variant="caption" color="text">
                                        {cardTheme.scenarioPrompt}
                                    </Typography>
                                    <div className="dev-effort-chips">
                                        {activeWeights.map((stat) => (
                                            <span key={stat} className="dev-effort-chip">
                                                <Typography variant="caption" size="xs" color="muted">
                                                    {EFFORT_STAT_META[stat].short}
                                                </Typography>
                                                <Typography variant="caption" size="xs" color="gold">
                                                    {Math.round(profile.statWeights[stat] * 100)}%
                                                </Typography>
                                            </span>
                                        ))}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : null}

                {/* ── STEP 2: Select Level, Slots & Difficulty ───────────── */}
                {step === EFFORT_DEV_STEP.LEVEL ? (
                    <>
                        <div className="dev-effort-panel">
                            <div className="dev-effort-row">
                                <Typography variant="caption" color="muted">NIVEL DE MISIÓN</Typography>
                                <Typography variant="subtitle" color="gold">Lv.{level}</Typography>
                            </div>
                            <div className="dev-effort-grid-4">
                                <Button height="sm" label="-5" onClick={() => adjustLevel(-5)} />
                                <Button height="sm" label="-1" onClick={() => adjustLevel(-1)} />
                                <Button height="sm" label="+1" onClick={() => adjustLevel(1)} />
                                <Button height="sm" label="+5" onClick={() => adjustLevel(5)} />
                            </div>
                            <div className="dev-effort-grid-4">
                                {EFFORT_LEVEL_PRESETS.map((presetLv) => (
                                    <Button
                                        key={presetLv}
                                        height="sm"
                                        label={`Lv.${presetLv}`}
                                        selected={level === presetLv}
                                        onClick={() => setLevel(presetLv)}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="dev-effort-panel">
                            <Typography variant="caption" color="muted">EQUIPO Y DIFICULTAD</Typography>
                            <div className="dev-effort-grid-3">
                                {EFFORT_SLOT_PRESETS.map((slotCount) => (
                                    <Button
                                        key={slotCount}
                                        height="sm"
                                        label={`${slotCount} PJ`}
                                        selected={slots === slotCount}
                                        onClick={() => setSlots(slotCount)}
                                    />
                                ))}
                            </div>
                            <div className="dev-effort-grid-3">
                                {EFFORT_DIFFICULTY_OPTIONS.map((opt) => (
                                    <Button
                                        key={opt.id}
                                        height="sm"
                                        label={opt.label}
                                        value={opt.pctLabel}
                                        selected={difficulty === opt.id}
                                        onClick={() => setDifficulty(opt.id)}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="dev-effort-panel">
                            <div className="dev-effort-row">
                                <Typography variant="caption" color="muted">BENCHMARK PURO (X)</Typography>
                                <Typography variant="value" color="gold">
                                    {mission.benchmark.pureCharacterPower} pts / PJ
                                </Typography>
                            </div>
                            <div className="dev-effort-chips">
                                <span className="dev-effort-chip">
                                    <Typography variant="caption" size="xs" color="muted">Base</Typography>
                                    <Typography variant="caption" size="xs" color="text">
                                        {mission.benchmark.components.baseScore}
                                    </Typography>
                                </span>
                                <span className="dev-effort-chip">
                                    <Typography variant="caption" size="xs" color="muted">Growth</Typography>
                                    <Typography variant="caption" size="xs" color="text">
                                        {mission.benchmark.components.growthScore}
                                    </Typography>
                                </span>
                                <span className="dev-effort-chip">
                                    <Typography variant="caption" size="xs" color="muted">
                                        Job Lv.{mission.benchmark.expectedJobLevel}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="text">
                                        {mission.benchmark.components.jobScore}
                                    </Typography>
                                </span>
                                <span className="dev-effort-chip">
                                    <Typography variant="caption" size="xs" color="muted">
                                        Items 5×{mission.benchmark.itemWeightPerSlot}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="text">
                                        {mission.benchmark.components.itemScore}
                                    </Typography>
                                </span>
                            </div>
                            <div className="dev-effort-row">
                                <Typography variant="caption" color="muted">
                                    Objetivo ({Math.round(mission.difficultyRatio * 100)}% × {slots} PJ)
                                </Typography>
                                <Typography variant="subtitle" color="accent">
                                    {mission.targetEffort} pts
                                </Typography>
                            </div>
                        </div>
                    </>
                ) : null}

                {/* ── STEP 3: Select Pre-Built Team ──────────────────────── */}
                {step === EFFORT_DEV_STEP.TEAM ? (
                    <div className="dev-effort-list">
                        {presetOptions.map(({ meta, squad, evaluation }) => {
                            const selected = meta.id === selectedPreset;
                            const diag = diagnosticOf(
                                evaluation.passesWithoutClicks,
                                evaluation.winnableWithClicks,
                            );
                            const ratioPct = Math.round(evaluation.powerRatio * 100);
                            return (
                                <button
                                    key={meta.id}
                                    type="button"
                                    className={`dev-effort-card${selected ? ' dev-effort-card--selected' : ''}`}
                                    onClick={() => setSelectedPreset(meta.id)}
                                >
                                    <div className="dev-effort-row">
                                        <Typography variant="subtitle" color="accent" truncate>
                                            {meta.title}
                                        </Typography>
                                        <Typography variant="caption" color={diag.color}>
                                            {diag.label}
                                        </Typography>
                                    </div>
                                    <Typography variant="caption" color="muted">
                                        {meta.summary}
                                    </Typography>
                                    <div className="dev-effort-row">
                                        <div className="dev-effort-portraits">
                                            {squad.map((member) => {
                                                const job = heldJobOf(member);
                                                return (
                                                    <img
                                                        key={member.id}
                                                        className="dev-effort-portrait"
                                                        src={portraitUrlOfJob(job?.id)}
                                                        alt={member.name}
                                                        title={`${member.name} · Lv.${member.experience.level}`}
                                                    />
                                                );
                                            })}
                                            <Typography variant="caption" color="text">
                                                {squad.map((m) => `Lv.${m.experience.level}`).join(' · ')}
                                            </Typography>
                                        </div>
                                        <Typography variant="value" color="gold">
                                            {evaluation.party.totalScore} ({ratioPct}%)
                                        </Typography>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : null}

                {/* ── STEP 4: Live Effort Mission Prototype ──────────────── */}
                {step === EFFORT_DEV_STEP.MISSION && snapshot ? (
                    <>
                        <div
                            className={[
                                'dev-effort-stage',
                                snapshot.status === 'won' ? 'dev-effort-stage--won' : '',
                                snapshot.status === 'lost' ? 'dev-effort-stage--lost' : '',
                            ].filter(Boolean).join(' ')}
                        >
                            <div className="dev-effort-row">
                                <Typography variant="subtitle" color="accent" truncate>
                                    {theme.scenarioTitle}
                                </Typography>
                                <Typography variant="caption" color="gold">
                                    Lv.{mission.level}
                                </Typography>
                            </div>
                            <Typography variant="caption" color="muted">
                                {theme.scenarioPrompt}
                            </Typography>

                            <div className="dev-effort-stage-crew">
                                {activePreset.squad.map((member) => {
                                    const job = heldJobOf(member);
                                    return (
                                        <div
                                            key={member.id}
                                            className={`dev-effort-actor${pushPulse ? ' dev-effort-actor--push' : ''}`}
                                        >
                                            <img
                                                className="dev-effort-actor-img"
                                                src={portraitUrlOfJob(job?.id)}
                                                alt={member.name}
                                            />
                                            <Typography variant="caption" size="xs" color="text" truncate>
                                                {member.name}
                                            </Typography>
                                        </div>
                                    );
                                })}

                                {popup ? (
                                    <div className="dev-effort-popups" aria-live="polite">
                                        <span key={popup.id} className="dev-effort-popup">
                                            <Typography variant="value" color="gold">
                                                +{popup.deltaPoints.toFixed(2)}
                                            </Typography>
                                        </span>
                                    </div>
                                ) : null}
                            </div>

                            <div className="dev-effort-meter">
                                <div className="dev-effort-row">
                                    <Typography variant="caption" color="muted">PROGRESO DE ESFUERZO</Typography>
                                    <Typography variant="value" color="gold">
                                        {snapshot.totalPoints.toFixed(1)} / {snapshot.targetEffort.toFixed(1)}
                                    </Typography>
                                </div>
                                <Bar
                                    size="lg"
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

                            <div className="dev-effort-meter">
                                <div className="dev-effort-row">
                                    <Typography variant="caption" color="muted">
                                        TICKS ({snapshot.currentTick}/{snapshot.totalTicks})
                                    </Typography>
                                    <Typography variant="caption" color="text">
                                        {snapshot.remainingSec.toFixed(1)}s
                                    </Typography>
                                </div>
                                <Bar
                                    size="sm"
                                    value={snapshot.currentTick}
                                    max={snapshot.totalTicks}
                                    tone="mana"
                                />
                            </div>
                        </div>

                        <div className="dev-effort-panel">
                            <div className="dev-effort-stats-grid">
                                <div className="dev-effort-stat-box">
                                    <Typography variant="caption" size="xs" color="muted">BASE EQUIPO</Typography>
                                    <Typography variant="value" color="text">
                                        {snapshot.basePoints.toFixed(1)} / {snapshot.partyPower.toFixed(1)}
                                    </Typography>
                                </div>
                                <div className="dev-effort-stat-box">
                                    <Typography variant="caption" size="xs" color="muted">BONUS CLICKS</Typography>
                                    <Typography variant="value" color="gold">
                                        +{snapshot.clickBonusPoints.toFixed(1)} ({Math.round(snapshot.clickBonusRatio * 1000) / 10}%)
                                    </Typography>
                                </div>
                            </div>

                            {outcome ? (
                                <div
                                    className={`dev-effort-banner-result dev-effort-banner-result--${outcome.status}`}
                                    role="status"
                                >
                                    <Typography
                                        variant="subtitle"
                                        color={outcome.status === 'won' ? 'heal' : 'danger'}
                                    >
                                        {outcome.status === 'won' ? '¡ESFUERZO COMPLETADO!' : 'ESFUERZO FALLIDO'}
                                    </Typography>
                                    <Typography variant="caption" color="text">
                                        {outcome.status === 'won' ? theme.winText : theme.failText}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="muted">
                                        {`Ticks: ${outcome.ticksElapsed}/${outcome.totalTicks} · ` +
                                            `Clicks: ${outcome.clicks} · ` +
                                            `Total: ${outcome.totalPoints.toFixed(1)}/${outcome.targetEffort.toFixed(1)}`}
                                    </Typography>
                                </div>
                            ) : (
                                <Typography variant="caption" color="muted">
                                    {snapshot.status === 'idle' ?
                                        'Pulsa "Empezar Esfuerzo" abajo y clicka el botón (o Espacio) para empujar.' :
                                        `Pulsa "${theme.actionLabel}" en la botonera ` +
                                        `(${snapshot.clicks}/${mission.clicker.maxClicks} clicks).`}
                                </Typography>
                            )}
                        </div>
                    </>
                ) : null}
            </div>
        </Layout>
    );
}
