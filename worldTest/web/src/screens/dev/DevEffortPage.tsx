import { useMemo, useState } from 'react';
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
    evaluateEffortAttempt,
    expectedJobLevelFor,
} from '@core/effort';
import type {
    EffortDifficultyId,
    EffortMission,
    EffortProfile,
    EffortTypeId,
} from '@core/effort';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { EffortMissionView } from '../../components/effort';
import { UnitTile } from '../../components/team/UnitTile';
import '../../components/team/TeamRoster.css';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Panel } from '../../ui/panel';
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
 * mission level, participant count (1..4), and preset archetype.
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
                `Mix ${finalJob?.title ?? ''}${suffix}`.trim(),
                jobs.alternate,
                jobs.primary,
                missionLevel,
                expectedJobLv,
            ));
            continue;
        }

        if (presetId === EFFORT_TEAM_PRESET_ID.CLUTCH) {
            // Mixes slightly under-leveled alternate/off-role units so larger squads test the handicap.
            const clutchLevel = clampLevel(Math.max(1, Math.round(missionLevel * 0.72)));
            const clutchJobLv = Math.max(1, expectedJobLv - 2);
            const jobId = index >= 2 ? jobs.mismatched : jobs.alternate;
            const job = jobById(jobId);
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

function topStatBadgeOf(profile: EffortProfile): string {
    const sorted = [...EFFORT_STAT_KEYS].sort((a, b) => profile.statWeights[b] - profile.statWeights[a]);
    const top = sorted[0];
    return `${EFFORT_STAT_META[top].short} ${Math.round(profile.statWeights[top] * 100)}%`;
}

/**
 * `/dev/effort`: 4-step interactive sandbox for Effort missions.
 * Reuses shared UI primitives (`Layout`, `ActionBar`, `Button`, `Panel`, `UnitTile`,
 * `Icon`, `Typography`) and mounts the reusable `EffortMissionView` on step 4.
 * Every step fits strictly inside the 80u x 100u (320x400px) Container with zero scroll.
 */
export function DevEffortPage() {
    const { navigate } = useNavigation();

    const [step, setStep] = useState<EffortDevStep>(EFFORT_DEV_STEP.TYPE);
    const [effortType, setEffortType] = useState<EffortTypeId>(EFFORT_DEFAULT_TYPE);
    const [level, setLevel] = useState<Level>(EFFORT_DEFAULT_LEVEL);
    const [slots, setSlots] = useState<number>(EFFORT_DEFAULT_SLOTS);
    const [difficulty, setDifficulty] = useState<EffortDifficultyId>(EFFORT_DEFAULT_DIFFICULTY);
    const [selectedPreset, setSelectedPreset] = useState<EffortTeamPresetId>(EFFORT_TEAM_PRESET_ID.CLUTCH);
    const [previewUnitId, setPreviewUnitId] = useState<string | null>(null);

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

    const activeMemberScoreById = useMemo(
        () => new Map(activePreset.evaluation.party.members.map((m) => [m.characterId, m.totalScore])),
        [activePreset.evaluation.party.members],
    );

    const adjustLevel = (delta: number) => {
        setLevel((prev) => clampLevel(prev + delta));
    };

    // ── Step 4 mounts the standalone, reusable EffortMissionView component ──
    if (step === EFFORT_DEV_STEP.MISSION) {
        return (
            <EffortMissionView
                mission={mission}
                participants={activePreset.squad}
                topTitle="Effort Sandbox"
                allowRetry
                backLabel="Equipo"
                secondaryEndAction={{
                    id: 'change-team',
                    label: 'Equipo',
                    sub: 'Cambiar preset',
                    icon: { symbol: 'groups', color: 'var(--accent)' },
                    onClick: () => setStep(EFFORT_DEV_STEP.TEAM),
                }}
                onExit={() => setStep(EFFORT_DEV_STEP.TEAM)}
            />
        );
    }

    const stepIndex = STEP_LABELS.findIndex((entry) => entry.id === step);
    const activeWeights = EFFORT_STAT_KEYS
        .filter((stat) => mission.profile.statWeights[stat] > 0)
        .sort((a, b) => mission.profile.statWeights[b] - mission.profile.statWeights[a]);

    const slotRatiosText = mission.slotDifficultyRatios
        .map((ratio) => `${Math.round(ratio * 100)}%`)
        .join(' + ');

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
                sub: `Actual: Lv.${level} · ${slots} PJ`,
                icon: { symbol: 'arrow_forward', color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: () => setStep(EFFORT_DEV_STEP.LEVEL),
            },
        ];
    } else if (step === EFFORT_DEV_STEP.LEVEL) {
        const avgPct = Math.round(mission.effectiveDifficultyRatio * 100);
        banner = `Lv.${level} · ${slots} PJ (${avgPct}% media) · Obj ${mission.targetEffort}`;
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
    } else {
        banner = `${activePreset.meta.title} · ${activePreset.evaluation.party.totalScore} / ${mission.targetEffort}`;
        cells = [
            {
                id: 'launch-mission',
                label: 'Lanzar Misión',
                sub: theme.scenarioTitle,
                icon: { symbol: theme.actionIcon, color: 'var(--gold)' },
                accent: 'gold',
                wide: true,
                onClick: () => setStep(EFFORT_DEV_STEP.MISSION),
            },
        ];
        backConfig = { label: 'Nivel', onClick: () => setStep(EFFORT_DEV_STEP.LEVEL) };
    }

    const activeDiag = diagnosticOf(
        activePreset.evaluation.passesWithoutClicks,
        activePreset.evaluation.winnableWithClicks,
    );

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

                <div className="dev-effort-body">
                    {/* ── STEP 1: Select Effort Type ─────────────────────── */}
                    {step === EFFORT_DEV_STEP.TYPE ? (
                        <>
                            <div className="dev-effort-button-stack">
                                {ALL_EFFORT_PROFILES.map((profile) => {
                                    const cardTheme = EFFORT_MISSION_THEMES[profile.id];
                                    const selected = profile.id === effortType;
                                    return (
                                        <Button
                                            key={profile.id}
                                            height="lg"
                                            label={cardTheme.scenarioTitle}
                                            sublabel={profile.title}
                                            value={topStatBadgeOf(profile)}
                                            accent={cardTheme.accent}
                                            selected={selected}
                                            iconNode={
                                                <Icon
                                                    source={{
                                                        symbol: cardTheme.headerIcon,
                                                        color: selected ? 'var(--hairline)' : cardTheme.accentColorVar,
                                                    }}
                                                    size="m"
                                                />
                                            }
                                            onClick={() => setEffortType(profile.id)}
                                        />
                                    );
                                })}
                            </div>

                            <Panel
                                variant="modal"
                                tone="gold"
                                padding="sm"
                                gap="xs"
                                className="dev-effort-preview"
                            >
                                <div className="dev-effort-row">
                                    <Typography variant="subtitle" color="accent" truncate>
                                        {theme.scenarioTitle}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="gold">
                                        {`Ref: ${jobById(mission.profile.referenceJobId)?.title ?? 'Hero'}`}
                                    </Typography>
                                </div>

                                <Typography variant="caption" size="sm" color="text">
                                    {theme.scenarioPrompt}
                                </Typography>

                                <div className="dev-effort-chips">
                                    {activeWeights.map((stat) => (
                                        <span key={stat} className="dev-effort-chip">
                                            <Typography variant="caption" size="xs" color="muted">
                                                {EFFORT_STAT_META[stat].short}
                                            </Typography>
                                            <Typography variant="caption" size="xs" color="gold">
                                                {Math.round(mission.profile.statWeights[stat] * 100)}%
                                            </Typography>
                                        </span>
                                    ))}
                                </div>

                                <Typography variant="caption" size="xs" color="muted">
                                    Pesos sobre weight points · 100 ticks ({mission.clicker.durationSec}s) · Clicker +20%
                                </Typography>
                            </Panel>
                        </>
                    ) : null}

                    {/* ── STEP 2: Select Level, Slots (1-4) & Difficulty ─── */}
                    {step === EFFORT_DEV_STEP.LEVEL ? (
                        <>
                            <Panel variant="well" padding="sm" gap="xs">
                                <div className="dev-effort-row">
                                    <Typography variant="caption" size="sm" color="muted">NIVEL DE MISIÓN</Typography>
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
                            </Panel>

                            <Panel variant="well" padding="sm" gap="xs">
                                <Typography variant="caption" size="sm" color="muted">EQUIPO Y DIFICULTAD</Typography>
                                <div className="dev-effort-grid-4">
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
                            </Panel>

                            <Panel variant="modal" padding="sm" gap="xs" className="dev-effort-preview">
                                <div className="dev-effort-row">
                                    <Typography variant="caption" size="sm" color="muted">BENCHMARK PURO (X)</Typography>
                                    <Typography variant="value" size="sm" color="gold">
                                        {mission.benchmark.pureCharacterPower} wt / PJ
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
                                            JLv.{mission.benchmark.expectedJobLevel}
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
                                    <Typography variant="caption" size="xs" color="muted">
                                        {slots > 1 ? 'Hándicap por PJ' : 'Escala 1 PJ'}
                                    </Typography>
                                    <Typography variant="caption" size="xs" color="text" truncate>
                                        {slotRatiosText}
                                    </Typography>
                                </div>

                                <div className="dev-effort-row">
                                    <Typography variant="caption" size="sm" color="muted">
                                        {`Objetivo (${Math.round(mission.effectiveDifficultyRatio * 100)}% media)`}
                                    </Typography>
                                    <Typography variant="subtitle" color="accent">
                                        {mission.targetEffort} pts
                                    </Typography>
                                </div>
                            </Panel>
                        </>
                    ) : null}

                    {/* ── STEP 3: Select Pre-Built Team ──────────────────── */}
                    {step === EFFORT_DEV_STEP.TEAM ? (
                        <>
                            <div className="dev-effort-button-stack">
                                {presetOptions.map(({ meta, evaluation }) => {
                                    const selected = meta.id === selectedPreset;
                                    const diag = diagnosticOf(
                                        evaluation.passesWithoutClicks,
                                        evaluation.winnableWithClicks,
                                    );
                                    const ratioPct = Math.round(evaluation.powerRatio * 100);
                                    return (
                                        <Button
                                            key={meta.id}
                                            height="md"
                                            label={meta.title}
                                            sublabel={diag.label}
                                            value={`${evaluation.party.totalScore} (${ratioPct}%)`}
                                            accent={meta.accent}
                                            selected={selected}
                                            onClick={() => {
                                                setSelectedPreset(meta.id);
                                                setPreviewUnitId(null);
                                            }}
                                        />
                                    );
                                })}
                            </div>

                            <Panel
                                variant="modal"
                                tone={selectedPreset === EFFORT_TEAM_PRESET_ID.MISMATCHED ? 'danger' : 'gold'}
                                padding="xs"
                                gap="xs"
                                className="dev-effort-preview"
                            >
                                <div className="dev-effort-row">
                                    <Typography variant="caption" size="sm" color={activeDiag.color} truncate>
                                        {activeDiag.label}
                                    </Typography>
                                    <Typography variant="value" size="sm" color="gold">
                                        {`${activePreset.evaluation.party.totalScore} / ${mission.targetEffort}`}
                                    </Typography>
                                </div>

                                <div className="dev-effort-crew-row">
                                    {activePreset.squad.map((member) => {
                                        const job = heldJobOf(member);
                                        const score = activeMemberScoreById.get(member.id) ?? 0;
                                        return (
                                            <UnitTile
                                                key={member.id}
                                                member={{
                                                    id: member.id,
                                                    name: member.name,
                                                    portraitUrl: portraitUrlOfJob(job?.id),
                                                    level: member.experience.level,
                                                    fainted: member.stats.hp <= 0,
                                                }}
                                                selected={previewUnitId === member.id}
                                                badge={`${Math.round(score)}`}
                                                badgeTone="picked"
                                                onSelect={() => setPreviewUnitId(member.id)}
                                            />
                                        );
                                    })}
                                </div>

                                <Typography variant="caption" size="xs" color="muted" truncate>
                                    {activePreset.meta.summary}
                                </Typography>
                            </Panel>
                        </>
                    ) : null}
                </div>
            </div>
        </Layout>
    );
}
