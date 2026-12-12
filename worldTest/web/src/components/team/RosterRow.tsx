import { Typography } from '../../ui/typography/Typography';
import type { RosterMemberView } from '../../state/team';

/**
 * Detailed full-width roster row (portrait, name, job/JLv, row, HP/MP).
 * Kept reusable for future squad-selection modals and pickers.
 */
export function RosterRow({
    member,
    selected,
    onSelect,
}: {
    member: RosterMemberView;
    selected: boolean;
    onSelect: () => void;
}) {
    const classes = [
        'team-card',
        selected && 'team-card--selected',
        member.fainted && 'team-card--fainted',
    ].filter(Boolean).join(' ');

    return (
        <button type="button" className={classes} onClick={onSelect}>
            <img className="team-portrait" src={member.portraitUrl} alt={member.name} />
            <div className="team-card-body">
                <div className="team-card-row">
                    <Typography variant="body" color="accent" truncate>
                        {member.name}
                    </Typography>
                    <span className="team-card-meta">
                        {member.pendingPicks > 0 ? (
                            <Typography variant="value" color="gold">↑{member.pendingPicks}</Typography>
                        ) : null}
                        <Typography variant="caption" color="lv">Lv.{member.level}</Typography>
                    </span>
                </div>
                <div className="team-card-row">
                    <Typography variant="caption" color="muted" truncate>
                        {member.jobTitle} · JLv.{member.jobLevel}
                    </Typography>
                    <Typography variant="caption" color="accent2">
                        {member.position.toUpperCase()}
                    </Typography>
                </div>
                <div className="team-card-row">
                    <Typography variant="caption" color={member.fainted ? 'danger' : 'hp'}>
                        HP {member.hp}/{member.totalHp}
                    </Typography>
                    <Typography variant="caption" color="xp">
                        MP {member.mana}/{member.totalMana}
                    </Typography>
                </div>
            </div>
        </button>
    );
}
