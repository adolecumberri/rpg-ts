import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useTeamView } from '../../state/team';
import type { RosterMemberView } from '../../state/team';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';

function RosterRow({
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

/** `/team`: active squad + reserve roster management and shortcuts to character/inventory. */
export function TeamScreen() {
    const session = useSession();
    const { toggleRosterActive } = useSessionActions();
    const view = useTeamView(session);
    const { navigate } = useNavigation();

    const [selectedId, setSelectedId] = useState<string | null>(
        () => view.activeMembers[0]?.id ?? null,
    );
    const [feedback, setFeedback] = useState<string | null>(null);

    const allMembers = [...view.activeMembers, ...view.benchMembers];
    const selected = allMembers.find((member) => member.id === selectedId) ?? view.activeMembers[0] ?? null;

    const handleToggleActive = () => {
        if (!selected) return;
        const ok = toggleRosterActive(selected.id);
        if (!ok) {
            setFeedback(selected.active ? 'At least one active member is required.' : 'Active squad is full.');
            return;
        }
        setFeedback(selected.active ? `${selected.name} moved to reserve.` : `${selected.name} joined the squad.`);
    };

    const cells: ActionBarCell[] = [
        {
            id: 'inspect',
            label: 'Details',
            sub: selected?.name ?? 'Character',
            icon: { symbol: 'badge', color: 'var(--accent)' },
            accent: 'gold',
            disabled: !selected,
            disabledReason: 'Select a character first.',
            onClick: () => {
                if (selected) navigate({ name: 'character', characterId: selected.id });
            },
        },
        {
            id: 'inventory',
            label: 'Inventory',
            sub: `${view.gold} G`,
            icon: { symbol: 'inventory_2', color: 'var(--accent)' },
            onClick: () => navigate({ name: 'inventory' }),
        },
        {
            id: 'toggle-active',
            label: selected?.active ? 'Bench' : 'Activate',
            sub: selected?.active ? 'To reserve' : 'To squad',
            icon: { symbol: 'swap_horiz', color: 'var(--accent)' },
            disabled: !selected || (selected.active && !view.canDeactivate),
            disabledReason: 'At least one active member is required.',
            onClick: handleToggleActive,
        },
        {
            id: 'missions',
            label: 'Missions',
            sub: 'Accepted',
            icon: { symbol: 'assignment', color: 'var(--accent)' },
            onClick: () => navigate({ name: 'missions' }),
        },
        {
            id: 'settings',
            label: 'Settings',
            sub: 'Save / Load',
            icon: { symbol: 'settings', color: 'var(--accent)' },
            onClick: () => navigate({ name: 'settings' }),
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Party</Typography>
                    <Icon source={{ symbol: 'groups', color: 'var(--accent)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={cells}
                    back={{
                        label: 'Back',
                        onClick: () => navigate(view.placeId ? { name: 'world', placeId: view.placeId } : { name: 'home' }),
                    }}
                />
            }
        >
            <div className="team-shell">
                <div className="team-summary-bar">
                    <Typography variant="caption" color="muted">
                        Active squad: {view.activeMembers.length}
                    </Typography>
                    <Typography variant="value" color="gold">{view.gold} G</Typography>
                </div>

                {feedback ? (
                    <div className="team-notice" role="status">
                        <Typography variant="label" color="accent">{feedback}</Typography>
                    </div>
                ) : null}

                <Typography variant="subtitle" color="muted">Active Squad</Typography>
                <div className="team-list">
                    {view.activeMembers.map((member) => (
                        <RosterRow
                            key={member.id}
                            member={member}
                            selected={selected?.id === member.id}
                            onSelect={() => {
                                if (selected?.id === member.id) {
                                    navigate({ name: 'character', characterId: member.id });
                                } else {
                                    setSelectedId(member.id);
                                    setFeedback(null);
                                }
                            }}
                        />
                    ))}
                </div>

                {view.benchMembers.length > 0 ? (
                    <>
                        <Typography variant="subtitle" color="muted">
                            Reserve ({view.benchMembers.length})
                        </Typography>
                        <div className="team-list">
                            {view.benchMembers.map((member) => (
                                <RosterRow
                                    key={member.id}
                                    member={member}
                                    selected={selected?.id === member.id}
                                    onSelect={() => {
                                        setSelectedId(member.id);
                                        setFeedback(null);
                                    }}
                                />
                            ))}
                        </div>
                    </>
                ) : null}

                <Outlet />
            </div>
        </Layout>
    );
}
