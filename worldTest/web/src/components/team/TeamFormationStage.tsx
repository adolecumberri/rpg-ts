import { useEffect, useState } from 'react';
import type { TeamPosition } from '@rpg';
import { SPRITES, spriteBoxStyle, spriteFrameStyle, spriteScaleFor } from '../../assets/sprites';
import type { RosterMemberView } from '../../state/team';
import { Typography } from '../../ui/typography/Typography';

const STAGE_LANES: readonly { position: TeamPosition; label: string }[] = [
    { position: 'back', label: 'BACK' },
    { position: 'center', label: 'CENTER' },
    { position: 'front', label: 'FRONT' },
];

function StageUnit({
    member,
    selected,
    staggered,
    onSelect,
}: {
    member: RosterMemberView;
    selected: boolean;
    staggered: boolean;
    onSelect: () => void;
}) {
    const sheet = SPRITES[member.spriteRole] ?? SPRITES.warrior;
    const idle = sheet.idle;
    const [frame, setFrame] = useState(0);

    useEffect(() => {
        if (idle.frames <= 1) return;
        const timer = window.setInterval(() => {
            setFrame((previous) => (previous + 1) % idle.frames);
        }, idle.frameMs);
        return () => window.clearInterval(timer);
    }, [idle]);

    // 16x16 sprites fill their full box; 64x64 sheets carry generous padding.
    const spriteBox = idle.frameWidth <= 16 ? 26 : 46;
    const classes = [
        'team-stage-unit',
        selected && 'team-stage-unit--selected',
        staggered && 'team-stage-unit--staggered',
        member.fainted && 'team-stage-unit--fainted',
    ].filter(Boolean).join(' ');

    return (
        <button
            type="button"
            className={classes}
            aria-label={`Select ${member.name}`}
            aria-pressed={selected}
            onClick={onSelect}
        >
            {selected ? (
                <span className="team-stage-cursor" aria-hidden="true">▼</span>
            ) : null}
            <span className="team-stage-sprite-wrap">
                <span
                    className="team-stage-sprite"
                    style={{
                        ...spriteBoxStyle(idle, spriteBox),
                        ...spriteFrameStyle(idle, frame, spriteScaleFor(spriteBox, idle)),
                    }}
                />
            </span>
            <span className="team-stage-tile" aria-hidden="true" />
        </button>
    );
}

/**
 * Final Fantasy Tactics–inspired live formation diorama showing the whole team
 * standing in their BACK / CENTER / FRONT lanes with animated sprites.
 */
export function TeamFormationStage({
    members,
    selectedId,
    onSelect,
}: {
    members: readonly RosterMemberView[];
    selectedId: string | null;
    onSelect: (member: RosterMemberView) => void;
}) {
    return (
        <section className="team-stage" aria-label="Team formation">
            <div className="team-stage-floor" aria-hidden="true" />
            <div className="team-stage-lanes">
                {STAGE_LANES.map((lane) => {
                    const laneMembers = members.filter((member) => member.position === lane.position);
                    const slotsClass = [
                        'team-stage-slots',
                        laneMembers.length >= 3 && 'team-stage-slots--crowded',
                    ].filter(Boolean).join(' ');
                    return (
                        <div key={lane.position} className="team-stage-lane">
                            <div className={slotsClass}>
                                {laneMembers.length > 0 ? (
                                    laneMembers.map((member, index) => (
                                        <StageUnit
                                            key={member.id}
                                            member={member}
                                            selected={member.id === selectedId}
                                            staggered={index % 2 === 1}
                                            onSelect={() => onSelect(member)}
                                        />
                                    ))
                                ) : (
                                    <span className="team-stage-empty-tile" aria-hidden="true" />
                                )}
                            </div>
                            <Typography variant="caption" color="muted" className="team-stage-lane-label">
                                {lane.label}
                            </Typography>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
