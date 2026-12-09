import { useEffect, useState } from 'react';
import type { Character } from '@rpg';
import type { Job, WorldSession } from '@core';
import { Button } from '../../ui/buttons/Button';
import { RichText } from '../../ui/typography/RichText';
import { Typography } from '../../ui/typography/Typography';
import { jobSkillRowsFor } from '../../state/team/jobSkills';
import type { JobSkillLadderRow } from '../../state/team/jobSkills';
import './Team.css';

/**
 * Shared job skill ladder panel (used on `/team/:characterId/jobs` and
 * `/team/:characterId/skills` Sub-Job tab). Renders each job skill in a
 * 2-column half-width grid with only its title + level, and opens a detail
 * modal with enriched `[tag]` description on click.
 */
export function JobSkillsPanel({
    session,
    character,
    job,
    title = 'JOB SKILLS',
    emptyText = 'No progression skills.',
}: {
    session: WorldSession;
    character: Character;
    job: Job;
    title?: string;
    emptyText?: string;
}) {
    const [inspectedSkill, setInspectedSkill] = useState<JobSkillLadderRow | null>(null);

    useEffect(() => {
        setInspectedSkill(null);
    }, [job.id, character.id]);

    const rows = jobSkillRowsFor(session, character, job);
    const showMeta = Boolean(
        inspectedSkill?.known &&
        (inspectedSkill.costLabel || inspectedSkill.effectSummary || inspectedSkill.passive),
    );

    return (
        <>
            <div className="jobs-panel">
                <Typography variant="caption" color="muted">{title}</Typography>
                {rows.length === 0 ? (
                    <Typography variant="caption" color="muted">{emptyText}</Typography>
                ) : (
                    <div className="jobs-skills-grid">
                        {rows.map((skill) => (
                            <button
                                key={skill.baseId}
                                type="button"
                                className="jobs-skill-btn"
                                onClick={() => setInspectedSkill(skill)}
                            >
                                <Typography
                                    variant="label"
                                    color={skill.known ? 'accent' : 'muted'}
                                    truncate
                                >
                                    {skill.name}
                                </Typography>
                                {skill.known ? (
                                    <Typography variant="caption" color="lv">Lv.{skill.level}</Typography>
                                ) : null}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {inspectedSkill ? (
                <div
                    className="team-modal-overlay"
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setInspectedSkill(null)}
                >
                    <div className="team-modal" onClick={(event) => event.stopPropagation()}>
                        <div className="team-card-row">
                            <Typography variant="subtitle" color="accent" truncate>
                                {inspectedSkill.name}
                            </Typography>
                            <Typography variant="caption" color="lv">
                                {inspectedSkill.known ?
                                    `Lv.${inspectedSkill.level}` :
                                    `JLv.${inspectedSkill.atJobLevel}`}
                            </Typography>
                        </div>
                        {showMeta ? (
                            <div className="jobs-modal-meta">
                                <Typography variant="caption" color="gold" className="jobs-modal-cost">
                                    {inspectedSkill.passive ?
                                        'Passive' :
                                        (inspectedSkill.costLabel ?? 'Active')}
                                </Typography>
                                {inspectedSkill.effectSummary ? (
                                    <RichText
                                        text={inspectedSkill.effectSummary}
                                        variant="caption"
                                        color="muted"
                                        truncate
                                    />
                                ) : null}
                            </div>
                        ) : null}
                        <RichText text={inspectedSkill.description} />
                        <Button
                            height="sm"
                            label="Close"
                            onClick={() => setInspectedSkill(null)}
                        />
                    </div>
                </div>
            ) : null}
        </>
    );
}
