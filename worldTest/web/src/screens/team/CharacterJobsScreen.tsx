import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import type { JobsId } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell, ActionBarSize } from '../../components/actionBar/ActionBar';
import { JobSkillsPanel } from '../../components/team/JobSkillsPanel';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useCharacterJobsView } from '../../state/team';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';

const JOBS_LG_LIMIT = 4;
const JOBS_UNPAGINATED_LIMIT = 6;

/** `/team/:characterId/jobs`: browse jobs, preview stat deltas & skills, and switch job. */
export function CharacterJobsScreen() {
    const { characterId = '' } = useParams();
    const session = useSession();
    const { changeJob } = useSessionActions();
    const view = useCharacterJobsView(session, characterId);
    const { navigate } = useNavigation();

    const [previewId, setPreviewId] = useState<JobsId | null>(null);
    const [feedbackModal, setFeedbackModal] = useState<string | null>(null);

    if (!view) {
        return (
            <Layout
                top={<Typography variant="title">Jobs</Typography>}
                bottom={
                    <ActionBar
                        size="lg"
                        cells={[]}
                        back={{ label: 'Back', wide: true, onClick: () => navigate({ name: 'team' }) }}
                    />
                }
            >
                <div className="jobs-shell">
                    <Typography variant="body" color="muted">Character not found: {characterId}</Typography>
                </div>
            </Layout>
        );
    }

    const preview = view.offeredJobs.find((entry) => entry.job.id === previewId) ??
        view.offeredJobs.find((entry) => entry.isCurrent) ??
        view.offeredJobs[0];

    const handleConfirmChange = () => {
        if (!preview || preview.isCurrent || !preview.unlocked) return;
        const result = changeJob(characterId, preview.job.id);
        setFeedbackModal(result.message);
    };

    const handleBack = () => navigate({ name: 'character', characterId });

    // Switch to MD when more than 4 jobs are offered so jobs, Back, Confirm,
    // and pagination (when > 6 jobs) all fit inside the fixed 48u bar.
    const barSize: ActionBarSize = view.offeredJobs.length > JOBS_LG_LIMIT ? 'md' : 'lg';
    const needsPagination = view.offeredJobs.length > JOBS_UNPAGINATED_LIMIT;

    const jobCells: ActionBarCell[] = view.offeredJobs.map((entry) => {
        const isSelected = preview?.job.id === entry.job.id;
        return {
            id: `job-${entry.job.id}`,
            label: entry.job.title,
            sub: entry.isCurrent ? 'Current' : entry.unlocked ? `JLv.${entry.level}` : 'Locked',
            selected: isSelected,
            icon: {
                symbol: entry.unlocked ? 'work' : 'lock',
                color: isSelected ? 'var(--bg-darker)' : entry.unlocked ? 'var(--accent)' : 'var(--muted)',
            },
            onClick: () => {
                setPreviewId(entry.job.id);
            },
        };
    });

    const confirmCell: ActionBarCell = {
        id: 'confirm-job',
        label: 'Confirm',
        sub: preview?.job.title ?? 'Change job',
        icon: { symbol: 'check', color: 'var(--gold)' },
        accent: 'gold',
        slot: needsPagination ? 6 : 8,
        disabled: !preview || preview.isCurrent || !preview.unlocked,
        disabledReason: !preview ?
            'Select a job first.' :
            preview.isCurrent ?
                'Already holding this job.' :
                preview.reason ?? 'Job is locked.',
        onClick: handleConfirmChange,
    };

    const pinnedBackCell: ActionBarCell = {
        id: 'back-pinned',
        label: 'Back',
        icon: { icon: 'atras' },
        slot: 5,
        onClick: handleBack,
    };

    const cells: ActionBarCell[] = needsPagination ?
        [...jobCells, pinnedBackCell, confirmCell] :
        [...jobCells, confirmCell];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{view.characterName} · Jobs</Typography>
                    <Icon source={{ symbol: 'work', color: 'var(--accent)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size={barSize}
                    cells={cells}
                    back={needsPagination ? undefined : { label: 'Back', slot: 7, onClick: handleBack }}
                />
            }
        >
            <div className="jobs-shell">
                {preview ? (
                    <>
                        <div className="jobs-panel">
                            <div className="team-card-row">
                                <img
                                    className="team-portrait"
                                    src={preview.portraitUrl}
                                    alt={preview.job.title}
                                />
                                <div className="team-card-body">
                                    <Typography variant="subtitle" color="accent">
                                        {preview.job.title}
                                    </Typography>
                                    <Typography variant="caption" color="lv">
                                        Job Lv.{preview.level}{preview.isCurrent ? ' · Equipped' : ''}
                                    </Typography>
                                    {!preview.unlocked && preview.reason ? (
                                        <Typography variant="caption" color="danger">
                                            {preview.reason}
                                        </Typography>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        <div className="jobs-panel">
                            <Typography variant="caption" color="muted">STAT COMPARISON</Typography>
                            <div className="jobs-stats-grid">
                                {preview.compareRows.map((row) => (
                                    <div key={row.key} className="jobs-stat-row">
                                        <span className="team-stat-label">
                                            <Icon id={row.icon} size="s" />
                                            <Typography variant="label" color="text">{row.label}</Typography>
                                        </span>
                                        <span className="team-stat-values">
                                            <Typography variant="caption" color="muted">{row.before}</Typography>
                                            <Typography variant="caption" color="muted">→</Typography>
                                            <Typography
                                                variant="value"
                                                color={row.delta > 0 ? 'heal' : row.delta < 0 ? 'danger' : 'text'}
                                            >
                                                {row.after}
                                            </Typography>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <JobSkillsPanel
                            session={session}
                            character={view.character}
                            job={preview.job}
                        />
                    </>
                ) : (
                    <Typography variant="body" color="muted">No jobs available.</Typography>
                )}

                {feedbackModal ? (
                    <div
                        className="team-modal-overlay"
                        role="dialog"
                        aria-modal="true"
                        onClick={() => setFeedbackModal(null)}
                    >
                        <div className="team-modal" onClick={(event) => event.stopPropagation()}>
                            <Typography variant="subtitle" color="accent">Job Changed</Typography>
                            <Typography variant="body" color="text">{feedbackModal}</Typography>
                            <Button
                                height="sm"
                                label="OK"
                                accent="gold"
                                onClick={() => setFeedbackModal(null)}
                            />
                        </div>
                    </div>
                ) : null}

                <Outlet />
            </div>
        </Layout>
    );
}
