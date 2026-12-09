import { useMemo, useState } from 'react';
import {
    BATTLEGROUND_PRESETS,
    JOBS_ID,
    buildBattlegroundUnit,
    registerGeneratedFight,
    simulateBattleground,
    statSummaryOf,
} from '@core';
import type {
    BattlegroundAiKey,
    BattlegroundSimResult,
    BattlegroundUnitSpec,
    JobsId,
    RowPosition,
} from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Bar } from '../../ui/bars';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';
import './BattlegroundPage.css';

type BgTab = 'setup' | 'stats' | 'result';
type BgSide = 'allies' | 'enemies';

const JOB_ORDER: readonly JobsId[] = [
    JOBS_ID.SOLDIER_JOB,
    JOBS_ID.ARCHER_JOB,
    JOBS_ID.MAGE_JOB,
    JOBS_ID.PIRATE_JOB,
    JOBS_ID.ADVENTURER_JOB,
];

const JOB_SHORT: Record<JobsId, string> = {
    [JOBS_ID.SOLDIER_JOB]: 'Soldier',
    [JOBS_ID.ARCHER_JOB]: 'Archer',
    [JOBS_ID.MAGE_JOB]: 'Mage',
    [JOBS_ID.PIRATE_JOB]: 'Pirate',
    [JOBS_ID.ADVENTURER_JOB]: 'Adventurer',
};

const ROW_ORDER: readonly RowPosition[] = ['front', 'center', 'back'];

const AI_ORDER: readonly BattlegroundAiKey[] = [
    'auto',
    'archer',
    'mage',
    'brute',
    'guardian',
    'hexer',
    'healer',
];

const AI_SHORT: Record<BattlegroundAiKey, string> = {
    auto: 'AI:Auto',
    archer: 'AI:Arch',
    mage: 'AI:Mage',
    brute: 'AI:Brute',
    guardian: 'AI:Tank',
    hexer: 'AI:Hex',
    healer: 'AI:Heal',
};

function nextIn<T>(list: readonly T[], current: T): T {
    const index = list.indexOf(current);
    return list[(index + 1) % list.length];
}

function cloneSpecs(specs: readonly BattlegroundUnitSpec[]): BattlegroundUnitSpec[] {
    return specs.map((spec) => ({
        ...spec,
        skills: spec.skills ? [...spec.skills] : undefined,
    }));
}

/**
 * `/dev/battleground`: Stat balance & AI combat sandbox.
 * Configure custom Ally/Enemy rosters by job, level, row, and gear; inspect
 * live stats & % defence mitigation; run instant 1× / 20× AI sims or launch
 * the exact matchup live inside the 3-row combat arena.
 */
export function BattlegroundPage() {
    const session = useSession();
    const { openBattle } = useSessionActions();
    const { navigate } = useNavigation();

    const defaultPreset = BATTLEGROUND_PRESETS[0];
    const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
    const [tab, setTab] = useState<BgTab>('setup');
    const [side, setSide] = useState<BgSide>('allies');
    const [allies, setAllies] = useState<BattlegroundUnitSpec[]>(() => cloneSpecs(defaultPreset.allies));
    const [enemies, setEnemies] = useState<BattlegroundUnitSpec[]>(() => cloneSpecs(defaultPreset.enemies));
    const [simResult, setSimResult] = useState<BattlegroundSimResult | null>(null);
    const [refLevel, setRefLevel] = useState<number>(20);

    const applyPreset = (presetId: string) => {
        const preset = BATTLEGROUND_PRESETS.find((entry) => entry.id === presetId);
        if (!preset) return;
        setActivePresetId(preset.id);
        setAllies(cloneSpecs(preset.allies));
        setEnemies(cloneSpecs(preset.enemies));
        setSimResult(null);
    };

    const updateUnit = (
        targetSide: BgSide,
        unitId: string,
        patch: Partial<BattlegroundUnitSpec>,
    ) => {
        const setter = targetSide === 'allies' ? setAllies : setEnemies;
        setter((list) => list.map((unit) => (unit.id === unitId ? { ...unit, ...patch } : unit)));
        setSimResult(null);
    };

    const removeUnit = (targetSide: BgSide, unitId: string) => {
        const setter = targetSide === 'allies' ? setAllies : setEnemies;
        setter((list) => (list.length <= 1 ? list : list.filter((unit) => unit.id !== unitId)));
        setSimResult(null);
    };

    const addUnit = (targetSide: BgSide) => {
        const setter = targetSide === 'allies' ? setAllies : setEnemies;
        setter((list) => {
            if (list.length >= 6) return list;
            const nextIndex = list.length + 1;
            const prefix = targetSide === 'allies' ? 'Ally' : 'Enemy';
            return [
                ...list,
                {
                    id: `bg_${targetSide}_${Date.now()}_${nextIndex}`,
                    name: `${prefix} ${nextIndex}`,
                    jobId: JOBS_ID.SOLDIER_JOB,
                    level: list[0]?.level ?? 5,
                    position: 'front',
                    ai: 'auto',
                    withGear: true,
                },
            ];
        });
        setSimResult(null);
    };

    const allySummaries = useMemo(
        () => allies.map((spec) => statSummaryOf(buildBattlegroundUnit(spec))),
        [allies],
    );
    const enemySummaries = useMemo(
        () => enemies.map((spec) => statSummaryOf(buildBattlegroundUnit(spec))),
        [enemies],
    );

    const jobComparison = useMemo(() => (
        [JOBS_ID.SOLDIER_JOB, JOBS_ID.ARCHER_JOB, JOBS_ID.MAGE_JOB].map((jobId) => statSummaryOf(
            buildBattlegroundUnit({
                id: `ref_${jobId}_${refLevel}`,
                name: JOB_SHORT[jobId],
                jobId,
                level: refLevel,
                position: jobId === JOBS_ID.SOLDIER_JOB ? 'front' : jobId === JOBS_ID.MAGE_JOB ? 'center' : 'back',
                withGear: true,
            }),
        ))
    ), [refLevel]);

    const handleRunSim = (runs: number) => {
        const result = simulateBattleground(allies, enemies, runs);
        setSimResult(result);
        setTab('result');
    };

    const handlePlayLive = () => {
        const fightId = 'dev_battleground';
        const enemySnapshot = cloneSpecs(enemies);
        const allyUnits = allies.map(buildBattlegroundUnit);
        registerGeneratedFight({
            id: fightId,
            mode: 'turn',
            placeId: session.currentPlaceId,
            enemies: () => enemySnapshot.map(buildBattlegroundUnit),
        });
        openBattle({
            fightId,
            placeId: session.currentPlaceId,
            missionId: '',
            customParty: allyUnits,
            sandbox: true,
            returnRoute: { name: 'devBattleground' },
        });
        navigate({ name: 'combat', combatId: fightId });
    };

    const handleBack = () => {
        const currentPlace = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
        navigate(currentPlace ? { name: 'world', placeId: currentPlace } : { name: 'home' });
    };

    const activeSpecs = side === 'allies' ? allies : enemies;
    const activeSummaries = side === 'allies' ? allySummaries : enemySummaries;

    const cells: ActionBarCell[] = [
        {
            id: 'sim-1',
            label: 'Sim ×1',
            sub: 'Run + log',
            icon: { symbol: 'play_arrow', color: 'var(--accent)' },
            onClick: () => handleRunSim(1),
        },
        {
            id: 'sim-20',
            label: 'Sim ×20',
            sub: 'Win rate',
            icon: { symbol: 'analytics', color: 'var(--info)' },
            accentColor: 'var(--info)',
            onClick: () => handleRunSim(20),
        },
        {
            id: 'play-live',
            label: 'Play Live',
            sub: '3-row arena',
            icon: { symbol: 'swords', color: 'var(--gold)' },
            accent: 'gold',
            onClick: handlePlayLive,
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Battleground</Typography>
                    <Icon source={{ symbol: 'science', color: 'var(--gold)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={`Allies ${allies.length} vs Enemies ${enemies.length}`}
                    cells={cells}
                    back={{ label: 'Back', wide: true, onClick: handleBack }}
                />
            }
        >
            <div className="bg-shell">
                <div className="bg-tabs-3">
                    <Button
                        height="sm"
                        label="Setup"
                        selected={tab === 'setup'}
                        onClick={() => setTab('setup')}
                    />
                    <Button
                        height="sm"
                        label="Stats"
                        selected={tab === 'stats'}
                        onClick={() => setTab('stats')}
                    />
                    <Button
                        height="sm"
                        label="Result"
                        value={simResult ? `${Math.round((simResult.allyWins / simResult.runs) * 100)}%` : undefined}
                        selected={tab === 'result'}
                        onClick={() => setTab('result')}
                    />
                </div>

                {tab === 'setup' ? (
                    <>
                        <div className="bg-panel">
                            <Typography variant="caption" color="muted">PRESETS</Typography>
                            <div className="bg-presets">
                                {BATTLEGROUND_PRESETS.map((preset) => (
                                    <Button
                                        key={preset.id}
                                        height="sm"
                                        label={preset.label}
                                        selected={activePresetId === preset.id}
                                        onClick={() => applyPreset(preset.id)}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="bg-panel">
                            <div className="bg-tabs-2">
                                <Button
                                    height="sm"
                                    label={`Allies (${allies.length})`}
                                    selected={side === 'allies'}
                                    onClick={() => setSide('allies')}
                                />
                                <Button
                                    height="sm"
                                    label={`Enemies (${enemies.length})`}
                                    selected={side === 'enemies'}
                                    onClick={() => setSide('enemies')}
                                />
                            </div>

                            {activeSpecs.map((unit, index) => {
                                const stats = activeSummaries[index];
                                return (
                                    <div key={unit.id} className="bg-unit-card">
                                        <div className="bg-row">
                                            <Typography variant="label" color="accent" truncate>
                                                {unit.name} · Lv.{unit.level} {JOB_SHORT[unit.jobId]}
                                            </Typography>
                                            <Button
                                                label="Remove"
                                                iconOnly
                                                height="sm"
                                                disabled={activeSpecs.length <= 1}
                                                iconNode={
                                                    <Icon source={{ symbol: 'close', color: 'var(--danger)' }} size="s" />
                                                }
                                                onClick={() => removeUnit(side, unit.id)}
                                            />
                                        </div>

                                        <div className="bg-controls-row">
                                            <Button
                                                height="sm"
                                                label={JOB_SHORT[unit.jobId]}
                                                onClick={() => updateUnit(side, unit.id, {
                                                    jobId: nextIn(JOB_ORDER, unit.jobId),
                                                    skills: undefined,
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label={unit.position.toUpperCase()}
                                                onClick={() => updateUnit(side, unit.id, {
                                                    position: nextIn(ROW_ORDER, unit.position),
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label={unit.withGear ? 'Gear' : 'Naked'}
                                                selected={Boolean(unit.withGear)}
                                                onClick={() => updateUnit(side, unit.id, {
                                                    withGear: !unit.withGear,
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label="+5 Lv"
                                                onClick={() => updateUnit(side, unit.id, {
                                                    level: Math.min(100, unit.level + 5),
                                                })}
                                            />
                                        </div>

                                        <div className="bg-controls-row">
                                            <Button
                                                height="sm"
                                                label="-5 Lv"
                                                onClick={() => updateUnit(side, unit.id, {
                                                    level: Math.max(1, unit.level - 5),
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label="-1 Lv"
                                                onClick={() => updateUnit(side, unit.id, {
                                                    level: Math.max(1, unit.level - 1),
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label="+1 Lv"
                                                onClick={() => updateUnit(side, unit.id, {
                                                    level: Math.min(100, unit.level + 1),
                                                })}
                                            />
                                            <Button
                                                height="sm"
                                                label={AI_SHORT[unit.ai ?? 'auto']}
                                                onClick={() => updateUnit(side, unit.id, {
                                                    ai: nextIn(AI_ORDER, unit.ai ?? 'auto'),
                                                })}
                                            />
                                        </div>

                                        {stats ? (
                                            <div className="bg-stat-line">
                                                <Typography variant="caption" color="hp">HP {stats.hp}</Typography>
                                                <Typography variant="caption" color="text">ATK {stats.attack}</Typography>
                                                <Typography variant="caption" color="accent2">MAG {stats.magic}</Typography>
                                                <Typography variant="caption" color="muted">
                                                    DEF {stats.defence} ({stats.physMitPercent}%)
                                                </Typography>
                                                <Typography variant="caption" color="muted">
                                                    MDEF {stats.magicDefence} ({stats.magMitPercent}%)
                                                </Typography>
                                                <Typography variant="caption" color="gold">
                                                    SPD {stats.speed} (int {stats.interval})
                                                </Typography>
                                            </div>
                                        ) : null}
                                    </div>
                                );
                            })}

                            <Button
                                height="sm"
                                label={`+ Add ${side === 'allies' ? 'Ally' : 'Enemy'}`}
                                disabled={activeSpecs.length >= 6}
                                onClick={() => addUnit(side)}
                            />
                        </div>
                    </>
                ) : null}

                {tab === 'stats' ? (
                    <>
                        <div className="bg-panel">
                            <div className="bg-row">
                                <Typography variant="caption" color="muted">JOB COMPARISON (WITH GEAR)</Typography>
                                <Typography variant="caption" color="gold">Lv.{refLevel}</Typography>
                            </div>
                            <div className="bg-controls-row">
                                {[1, 3, 10, 20].map((lv) => (
                                    <Button
                                        key={lv}
                                        height="sm"
                                        label={`Lv.${lv}`}
                                        selected={refLevel === lv}
                                        onClick={() => setRefLevel(lv)}
                                    />
                                ))}
                            </div>
                            {jobComparison.map((unit) => (
                                <div key={unit.id} className="bg-unit-card">
                                    <div className="bg-row">
                                        <Typography variant="label" color="gold">{unit.jobTitle}</Typography>
                                        <Typography variant="caption" color="muted">
                                            Range: {unit.range.toUpperCase()} · Int {unit.interval}
                                        </Typography>
                                    </div>
                                    <div className="bg-stat-line">
                                        <Typography variant="caption" color="hp">HP {unit.hp}</Typography>
                                        <Typography variant="caption" color="text">ATK {unit.attack}</Typography>
                                        <Typography variant="caption" color="accent2">MAG {unit.magic}</Typography>
                                        <Typography variant="caption" color="muted">
                                            DEF {unit.defence} ({unit.physMitPercent}%)
                                        </Typography>
                                        <Typography variant="caption" color="muted">
                                            MDEF {unit.magicDefence} ({unit.magMitPercent}%)
                                        </Typography>
                                        <Typography variant="caption" color="gold">SPD {unit.speed}</Typography>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="bg-panel">
                            <Typography variant="caption" color="muted">CURRENT MATCHUP ROSTER</Typography>
                            {allySummaries.map((unit) => (
                                <div key={unit.id} className="bg-unit-card">
                                    <Typography variant="label" color="hp">
                                        [A] {unit.name} · Lv.{unit.level} {unit.jobTitle} ({unit.position.toUpperCase()})
                                    </Typography>
                                    <Typography variant="caption" color="muted">
                                        HP {unit.hp} · ATK {unit.attack} · MAG {unit.magic} · DEF {unit.physMitPercent}%
                                        {' '}· MDEF {unit.magMitPercent}% · SPD {unit.speed}
                                    </Typography>
                                </div>
                            ))}
                            {enemySummaries.map((unit) => (
                                <div key={unit.id} className="bg-unit-card">
                                    <Typography variant="label" color="danger">
                                        [E] {unit.name} · Lv.{unit.level} {unit.jobTitle} ({unit.position.toUpperCase()})
                                    </Typography>
                                    <Typography variant="caption" color="muted">
                                        HP {unit.hp} · ATK {unit.attack} · MAG {unit.magic} · DEF {unit.physMitPercent}%
                                        {' '}· MDEF {unit.magMitPercent}% · SPD {unit.speed}
                                    </Typography>
                                </div>
                            ))}
                        </div>
                    </>
                ) : null}

                {tab === 'result' ? (
                    simResult ? (
                        <>
                            <div className="bg-panel">
                                <div className="bg-row">
                                    <Typography variant="subtitle" color="gold">
                                        Allies Win: {Math.round((simResult.allyWins / simResult.runs) * 100)}%
                                    </Typography>
                                    <Typography variant="caption" color="muted">
                                        {simResult.allyWins}W / {simResult.enemyWins}L / {simResult.draws}D
                                    </Typography>
                                </div>
                                <Bar
                                    value={simResult.allyWins}
                                    max={simResult.runs}
                                    tone={simResult.allyWins >= simResult.enemyWins ? 'hp' : 'enemy-hp'}
                                    size="md"
                                />
                                <Typography variant="caption" color="muted">
                                    Runs: {simResult.runs} · Avg Actions: {simResult.avgActions} · Avg Ticks: {simResult.avgTicks}
                                </Typography>
                            </div>

                            <div className="bg-panel">
                                <Typography variant="caption" color="muted">UNIT BREAKDOWN (AVG PER RUN)</Typography>
                                {simResult.allies.map((unit) => (
                                    <div key={unit.id} className="bg-unit-card">
                                        <div className="bg-row">
                                            <Typography variant="label" color="hp" truncate>
                                                {unit.name} (Lv.{unit.level})
                                            </Typography>
                                            <Typography variant="caption" color="gold">
                                                Surv {unit.survivalRate}% · HP {unit.avgRemainingHp}/{unit.stats.hp}
                                            </Typography>
                                        </div>
                                        <Typography variant="caption" color="muted">
                                            Dealt {unit.avgDamageDealt} · Taken {unit.avgDamageTaken} · Kills {unit.avgKills}
                                            {' '}· Acts {unit.avgActions}
                                        </Typography>
                                    </div>
                                ))}
                                {simResult.enemies.map((unit) => (
                                    <div key={unit.id} className="bg-unit-card">
                                        <div className="bg-row">
                                            <Typography variant="label" color="danger" truncate>
                                                {unit.name} (Lv.{unit.level})
                                            </Typography>
                                            <Typography variant="caption" color="gold">
                                                Surv {unit.survivalRate}% · HP {unit.avgRemainingHp}/{unit.stats.hp}
                                            </Typography>
                                        </div>
                                        <Typography variant="caption" color="muted">
                                            Dealt {unit.avgDamageDealt} · Taken {unit.avgDamageTaken} · Kills {unit.avgKills}
                                            {' '}· Acts {unit.avgActions}
                                        </Typography>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-panel">
                                <Typography variant="caption" color="muted">SAMPLE AI LOG (RUN #1)</Typography>
                                <div className="bg-log-list">
                                    {simResult.sampleLog.map((line, index) => (
                                        <div
                                            key={`${line.tick}-${index}`}
                                            className={`bg-log-entry${line.side === 'enemy' ? ' bg-log-entry--enemy' : ''}`}
                                        >
                                            <Typography variant="caption" color="text" truncate>
                                                T{line.tick} {line.actorName}: {line.actionLabel}
                                                {line.targetNames.length > 0 ? ` → ${line.targetNames.join(', ')}` : ''}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                color={line.heal > 0 ? 'hp' : 'gold'}
                                            >
                                                {line.damage > 0 ? `-${line.damage}` : line.heal > 0 ? `+${line.heal}` : 'fx'}
                                            </Typography>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="bg-panel">
                            <Typography variant="body" color="muted">
                                Tap Sim ×1 or Sim ×20 below to test the current matchup and inspect the AI log.
                            </Typography>
                        </div>
                    )
                ) : null}
            </div>
        </Layout>
    );
}
