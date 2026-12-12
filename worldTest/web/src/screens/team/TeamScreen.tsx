import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { TeamFormationStage } from '../../components/team/TeamFormationStage';
import { UnitTile } from '../../components/team/UnitTile';
import { TEAM_DOSSIER_STATS } from '../../constants/stats';
import { Bar } from '../../ui/bars';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession } from '../../state/session';
import { useTeamView } from '../../state/team';
import type { RosterMemberView } from '../../state/team';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';
import '../../components/team/TeamRoster.css';

/** `/team`: FFT-inspired unit roster with live tactical formation stage and compact unit plaques. */
export function TeamScreen() {
    const session = useSession();
    const view = useTeamView(session);
    const { navigate } = useNavigation();

    const [selectedId, setSelectedId] = useState<string | null>(
        () => view.members[0]?.id ?? null,
    );

    const selected = view.members.find((member) => member.id === selectedId) ?? view.members[0] ?? null;

    const handleUnitPick = (member: RosterMemberView) => {
        if (selected?.id === member.id) {
            navigate({ name: 'character', characterId: member.id });
            return;
        }
        setSelectedId(member.id);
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
                    <Icon source={{ symbol: 'groups', color: 'var(--accent)' }} size="s" />
                    <Typography variant="title" truncate>Party</Typography>
                    <Typography variant="value" color="gold" className="team-navbar-gold">
                        {view.gold} G
                    </Typography>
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
            <div className="team-fft-shell">
                <TeamFormationStage
                    members={view.members}
                    selectedId={selected?.id ?? null}
                    onSelect={handleUnitPick}
                />

                {selected ? (
                    <section className="team-dossier" aria-label={`${selected.name} overview`}>
                        <div className="team-dossier-head">
                            <div className="team-dossier-identity">
                                <Typography variant="body" color="gold" truncate>
                                    {selected.name}
                                </Typography>
                                <Typography variant="caption" color="muted" truncate>
                                    {selected.jobTitle} · JLv.{selected.jobLevel}
                                </Typography>
                            </div>
                            <div className="team-dossier-badges">
                                {selected.pendingPicks > 0 ? (
                                    <Typography variant="caption" color="gold">
                                        ↑{selected.pendingPicks}
                                    </Typography>
                                ) : null}
                                <span className="team-dossier-tag">
                                    <Typography variant="caption" color="accent2">
                                        {selected.position.toUpperCase()}
                                    </Typography>
                                </span>
                                <Typography variant="caption" color="lv">
                                    Lv.{selected.level}
                                </Typography>
                            </div>
                        </div>

                        <div className="team-dossier-bars">
                            <div className="team-dossier-meter">
                                <div className="team-dossier-meter-head">
                                    <Typography variant="caption" color="muted">HP</Typography>
                                    <Typography variant="caption" color={selected.fainted ? 'danger' : 'hp'}>
                                        {selected.hp}/{selected.totalHp}
                                    </Typography>
                                </div>
                                <Bar
                                    value={selected.hp}
                                    max={selected.totalHp}
                                    tone="hp"
                                    size="sm"
                                    tickEvery={20}
                                    className="team-dossier-bar"
                                />
                            </div>
                            <div className="team-dossier-meter">
                                <div className="team-dossier-meter-head">
                                    <Typography variant="caption" color="muted">MP</Typography>
                                    <Typography variant="caption" color="xp">
                                        {selected.mana}/{selected.totalMana}
                                    </Typography>
                                </div>
                                <Bar
                                    value={selected.mana}
                                    max={selected.totalMana}
                                    tone="mana"
                                    size="sm"
                                    className="team-dossier-bar"
                                />
                            </div>
                        </div>

                        <div className="team-dossier-stats">
                            {TEAM_DOSSIER_STATS.map((stat) => (
                                <span key={stat.key} className="team-dossier-stat" title={stat.label}>
                                    <Icon id={stat.icon} size="s" />
                                    <Typography
                                        variant="caption"
                                        style={{ '--typo-color': stat.colorVar } as CSSProperties}
                                    >
                                        {selected[stat.key]}
                                    </Typography>
                                </span>
                            ))}
                        </div>
                    </section>
                ) : null}

                <section className="team-deck" aria-label="Party units">
                    {view.members.map((member) => (
                        <UnitTile
                            key={member.id}
                            member={member}
                            selected={selected?.id === member.id}
                            onSelect={() => handleUnitPick(member)}
                        />
                    ))}
                </section>

                <Outlet />
            </div>
        </Layout>
    );
}
