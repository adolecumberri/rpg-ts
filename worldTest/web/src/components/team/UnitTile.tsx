import { Typography } from '../../ui/typography/Typography';
import type { RosterMemberView } from '../../state/team';

/**
 * Compact FFT-style unit plaque: portrait, name, and level only.
 */
export function UnitTile({
    member,
    selected,
    badge,
    badgeTone,
    onSelect,
}: {
    member: Pick<RosterMemberView, 'id' | 'name' | 'portraitUrl' | 'level' | 'fainted'>;
    selected: boolean;
    /** Optional corner tag (e.g. '✓', 'NPC', 'ESC') for party selection pickers. */
    badge?: string;
    badgeTone?: 'picked' | 'crew';
    onSelect: () => void;
}) {
    const classes = [
        'unit-tile',
        selected && 'unit-tile--selected',
        member.fainted && 'unit-tile--fainted',
    ].filter(Boolean).join(' ');

    return (
        <button
            type="button"
            className={classes}
            aria-pressed={selected}
            onClick={onSelect}
        >
            {badge ? (
                <span className={`unit-tile-badge${badgeTone ? ` unit-tile-badge--${badgeTone}` : ''}`}>
                    <Typography
                        variant="caption"
                        size="xs"
                        color={badgeTone === 'crew' ? 'accent2' : 'gold'}
                    >
                        {badge}
                    </Typography>
                </span>
            ) : null}
            <img
                className="unit-tile-portrait"
                src={member.portraitUrl}
                alt={member.name}
            />
            <Typography
                variant="label"
                color="lv"
                size="sm"
                style={{
                    position: 'absolute',
                    right: 'var(--u)',
                }}
            >
                Lv.{member.level}
            </Typography>
            <div style={{ width: 'calc(var(--u) * 18)' }}>

                <Typography
                    variant="caption"
                    color={selected ? 'gold' : 'accent'}
                    truncate
                    className="unit-tile-name"
                    size="sm"
                >
                    {member.name}
                </Typography>

            </div>
        </button>
    );
}
