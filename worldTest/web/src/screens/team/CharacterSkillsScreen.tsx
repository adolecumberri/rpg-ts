import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { JOBS_ID, isSkillId } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { JobSkillsPanel } from '../../components/team/JobSkillsPanel';
import { SkillScalingList } from '../../components/team/SkillScalingList';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { useToast } from '../../ui/toast';
import { RichText } from '../../ui/typography/RichText';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useCharacterSkillsView } from '../../state/team';
import type { SkillEntryView } from '../../state/team';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';

type SkillTab = 'primary' | 'secondary' | 'affinity' | 'passives';

function skillBadgeLabel(entry: SkillEntryView): string {
    if (entry.isActivation) return 'ACTIVATE';
    if (entry.level >= entry.maxLevel) return 'MAX';
    return `Lv.${entry.level}`;
}

/** `/team/:characterId/skills`: primary kit, affinity kit, skill enhancements, secondary job, and passive slots. */
export function CharacterSkillsScreen() {
    const { characterId = '' } = useParams();
    const session = useSession();
    const { setSecondaryJob, setPassiveSlot, enhanceSkill, enhanceAffinitySkill } = useSessionActions();
    const { showToast } = useToast();
    const view = useCharacterSkillsView(session, characterId);
    const { navigate } = useNavigation();

    const [tab, setTab] = useState<SkillTab>('primary');
    const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
    const [activePassiveSlot, setActivePassiveSlot] = useState<number | null>(null);

    if (!view) {
        return (
            <Layout
                top={<Typography variant="title">Skills</Typography>}
                bottom={
                    <ActionBar
                        size="lg"
                        cells={[]}
                        back={{ label: 'Back', wide: true, onClick: () => navigate({ name: 'team' }) }}
                    />
                }
            >
                <div className="team-shell">
                    <Typography variant="body" color="muted">Character not found: {characterId}</Typography>
                </div>
            </Layout>
        );
    }

    const skillsByTab: Record<SkillTab, readonly SkillEntryView[]> = {
        primary: view.primarySkills,
        secondary: view.secondarySkills,
        affinity: view.affinitySkills,
        passives: [],
    };
    const activeList = skillsByTab[tab];
    const selectedSkill = activeList.find((entry) => entry.baseId === selectedSkillId) ?? activeList[0] ?? null;
    const activePendingPicks = tab === 'affinity' ? view.affinityPendingPicks : view.pendingPicks;

    const panelHeading = (() => {
        if (tab !== 'affinity') return `${view.heldJobTitle} (JLv.${view.heldJobLevel})`;
        if (!view.affinityTitle) return 'No Affinity';
        return `${view.affinityTitle} (ALv.${view.affinityLevel})`;
    })();

    const handleEnhance = () => {
        if (!selectedSkill || !selectedSkill.canEnhance || activePendingPicks <= 0) return;
        if (tab === 'affinity') {
            if (isSkillId(selectedSkill.baseId)) {
                enhanceAffinitySkill(characterId, selectedSkill.baseId);
            }
            return;
        }
        enhanceSkill(characterId, selectedSkill.baseId);
    };

    const canUpgradeSelected = Boolean(
        selectedSkill &&
        selectedSkill.canEnhance &&
        activePendingPicks > 0,
    );
    const upgradeSub = !selectedSkill ?
        'Select skill' :
        selectedSkill.level >= selectedSkill.maxLevel ?
            'Max level' :
            `${selectedSkill.spec.name} → Lv.${selectedSkill.level + 1}`;
    const upgradeDisabledReason = !selectedSkill ?
        'Select a skill first.' :
        selectedSkill.level >= selectedSkill.maxLevel ?
            'Skill is already at max level.' :
            activePendingPicks <= 0 ?
                'No skill points available.' :
                'This skill cannot be upgraded.';

    const actionCells: ActionBarCell[] = [];
    if (tab === 'primary' || tab === 'affinity') {
        actionCells.push({
            id: 'upgrade-skill',
            label: 'Upgrade Skill',
            sub: upgradeSub,
            badge: activePendingPicks > 0 ? `↑${activePendingPicks}` : undefined,
            icon: { symbol: 'upgrade', color: 'var(--gold)' },
            accent: 'gold',
            slot: 5,
            wide: true,
            disabled: !canUpgradeSelected,
            disabledReason: upgradeDisabledReason,
            onClick: handleEnhance,
        });
    }

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{view.characterName} · Skills</Typography>
                    <Icon source={{ symbol: 'auto_awesome', color: 'var(--accent)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={actionCells}
                    back={{
                        label: 'Back',
                        slot: 7,
                        wide: true,
                        onClick: () => {
                            if (activePassiveSlot !== null) {
                                setActivePassiveSlot(null);
                                return;
                            }
                            navigate({ name: 'character', characterId });
                        },
                    }}
                />
            }
        >
            <div className="team-shell">
                <div className="skill-tabs">
                    <Button
                        height="sm"
                        label="Active"
                        value={view.primarySkills.length}
                        selected={tab === 'primary'}
                        onClick={() => {
                            setTab('primary');
                            setActivePassiveSlot(null);
                        }}
                    />
                    <Button
                        height="sm"
                        label="Sub-Job"
                        value={view.secondarySkills.length}
                        selected={tab === 'secondary'}
                        onClick={() => {
                            setTab('secondary');
                            setActivePassiveSlot(null);
                        }}
                    />
                    <Button
                        height="sm"
                        label="Affinity"
                        value={view.affinitySkills.length}
                        selected={tab === 'affinity'}
                        onClick={() => {
                            setTab('affinity');
                            setActivePassiveSlot(null);
                        }}
                    />
                    <Button
                        height="sm"
                        label="Passives"
                        selected={tab === 'passives'}
                        onClick={() => {
                            setTab('passives');
                        }}
                    />
                </div>

                {tab === 'primary' || tab === 'affinity' ? (
                    <>
                        <div className="team-panel">
                            <div className="team-card-row">
                                <Typography variant="caption" color="muted">
                                    {panelHeading}
                                </Typography>
                                <Typography variant="value" color={activePendingPicks > 0 ? 'gold' : 'muted'}>
                                    {activePendingPicks > 0 ? `↑ ${activePendingPicks} pts` : '0 pts'}
                                </Typography>
                            </div>
                            {activeList.length === 0 ? (
                                <Typography variant="caption" color="muted">No skills available.</Typography>
                            ) : (
                                <div className="team-list">
                                    {activeList.map((entry) => {
                                        const levelLabel = skillBadgeLabel(entry);
                                        const value = entry.canEnhance && activePendingPicks > 0 ?
                                            `${levelLabel} ↑` :
                                            levelLabel;
                                        return (
                                            <Button
                                                key={entry.baseId}
                                                height="sm"
                                                label={entry.spec.name}
                                                value={value}
                                                selected={selectedSkill?.baseId === entry.baseId}
                                                onClick={() => setSelectedSkillId(entry.baseId)}
                                            />
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {selectedSkill ? (
                            <div className="skill-card">
                                <div className="team-card-row">
                                    <Typography variant="subtitle" color="accent">{selectedSkill.spec.name}</Typography>
                                    <Typography variant="caption" color="lv">
                                        Lv.{selectedSkill.level}/{selectedSkill.maxLevel}
                                        {selectedSkill.spec.manaCost ? ` · ${selectedSkill.spec.manaCost} MP` : ''}
                                        {selectedSkill.spec.affinityXp ? ` · +${selectedSkill.spec.affinityXp} AXP` : ''}
                                    </Typography>
                                </div>
                                <RichText text={selectedSkill.spec.description} />
                                <SkillScalingList
                                    rows={selectedSkill.scaling}
                                    level={selectedSkill.level}
                                />
                            </div>
                        ) : null}
                    </>
                ) : tab === 'secondary' ? (
                    <>
                        <div className="team-panel">
                            <Typography variant="caption" color="muted">
                                SECONDARY JOB:{' '}
                                {view.secondaryJob ?
                                    (view.secondaryJob.id === JOBS_ID.ADVENTURER_JOB ?
                                        'Objects' :
                                        view.secondaryJob.title) :
                                    'None'}
                            </Typography>
                            <div className="team-list">
                                {view.pickableSecondaryJobs.length === 0 ? (
                                    <Typography variant="caption" color="muted">
                                        Hold another job first to unlock sub-job skills.
                                    </Typography>
                                ) : (
                                    view.pickableSecondaryJobs.map((job) => {
                                        const isSelected = view.secondaryJob?.id === job.id;
                                        const label = job.id === JOBS_ID.ADVENTURER_JOB ? 'Objects' : job.title;
                                        return (
                                            <Button
                                                key={job.id}
                                                height="sm"
                                                label={label}
                                                selected={isSelected}
                                                onClick={() => {
                                                    setSecondaryJob(characterId, isSelected ? null : job.id);
                                                }}
                                            />
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {view.secondaryJob ? (
                            <JobSkillsPanel
                                session={session}
                                character={view.character}
                                job={view.secondaryJob}
                                title="SUB-JOB SKILLS"
                            />
                        ) : null}
                    </>
                ) : (
                    <>
                        <div className="team-panel">
                            <Typography variant="caption" color="muted">PASSIVE SLOTS</Typography>
                            <div className="team-list">
                                {view.passiveSlots.map((slot) => (
                                    <Button
                                        key={slot.index}
                                        height="sm"
                                        label={slot.name}
                                        sublabel={`Passive Slot ${slot.index + 1}`}
                                        selected={activePassiveSlot === slot.index}
                                        onClick={() => setActivePassiveSlot(slot.index)}
                                    />
                                ))}
                            </div>
                        </div>

                        {activePassiveSlot !== null ? (
                            <div className="team-panel">
                                <Typography variant="caption" color="muted">
                                    CHOOSE FOR SLOT {activePassiveSlot + 1}
                                </Typography>
                                {view.passiveCandidates.length === 0 ? (
                                    <Typography variant="caption" color="muted">
                                        No passive skills learned yet.
                                    </Typography>
                                ) : (
                                    <div className="team-list">
                                        {view.passiveCandidates.map((candidate) => (
                                            <Button
                                                key={candidate.skillId}
                                                height="sm"
                                                label={candidate.name}
                                                sublabel={candidate.jobTitle}
                                                onClick={() => {
                                                    const result = setPassiveSlot(
                                                        characterId,
                                                        activePassiveSlot,
                                                        candidate.skillId,
                                                    );
                                                    showToast(result.message, { tone: result.ok ? 'gold' : 'danger' });
                                                    setActivePassiveSlot(null);
                                                }}
                                            />
                                        ))}
                                    </div>
                                )}
                                {view.passiveSlots[activePassiveSlot]?.skillId ? (
                                    <Button
                                        height="sm"
                                        label="Unequip passive"
                                        accent="danger"
                                        onClick={() => {
                                            const result = setPassiveSlot(characterId, activePassiveSlot, null);
                                            showToast(result.message, { tone: result.ok ? 'accent' : 'danger' });
                                            setActivePassiveSlot(null);
                                        }}
                                    />
                                ) : null}
                            </div>
                        ) : null}
                    </>
                )}

                <Outlet />
            </div>
        </Layout>
    );
}
