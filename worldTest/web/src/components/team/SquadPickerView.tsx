import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Character } from '@rpg';
import { Layout } from '../layout/Layout';
import { ActionBar } from '../actionBar/ActionBar';
import type { ActionBarCell, ActionIcon } from '../actionBar/ActionBar';
import { TeamFormationStage } from './TeamFormationStage';
import { UnitTile } from './UnitTile';
import { TEAM_DOSSIER_STATS } from '../../constants/stats';
import { rosterMemberViewOf } from '../../state/team';
import type { RosterMemberView } from '../../state/team';
import { Bar } from '../../ui/bars';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import './Team.css';
import './TeamRoster.css';

export type SquadUnitRole = 'player' | 'npc' | 'escort';

export type SquadCrewEntry = {
    character: Character;
    role: Exclude<SquadUnitRole, 'player'>;
    fallbackJobTitle?: string;
};

type PickerUnit = RosterMemberView & {
    role: SquadUnitRole;
};

/**
 * Shared full-screen FFT-style squad picker used by both transport runs
 * (`TransportPartyPickerView`) and normal fights (`CombatScreen`).
 */
export function SquadPickerView({
    title = 'Select Squad',
    confirmLabel = 'Fight!',
    confirmIcon = { symbol: 'swords', color: 'var(--gold)' },
    cancelLabel = 'Cancel',
    teamMembers,
    crew = [],
    maxSlots,
    selectedIds,
    onToggleMember,
    onConfirm,
    onCancel,
}: {
    title?: string;
    confirmLabel?: string;
    confirmIcon?: ActionIcon;
    cancelLabel?: string;
    teamMembers: readonly Character[];
    crew?: readonly SquadCrewEntry[];
    maxSlots: number;
    selectedIds: readonly string[];
    onToggleMember: (id: string) => void;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const playerUnits = useMemo<PickerUnit[]>(
        () => teamMembers.map((character) => ({
            ...rosterMemberViewOf(character, true),
            role: 'player',
        })),
        [teamMembers],
    );

    const crewUnits = useMemo<PickerUnit[]>(
        () => crew.map((member) => ({
            ...rosterMemberViewOf(
                member.character,
                true,
                member.fallbackJobTitle ?? (member.role === 'escort' ? 'Escort' : 'Ally'),
            ),
            role: member.role,
        })),
        [crew],
    );

    const stageMembers = useMemo(
        () => [
            ...playerUnits.filter((unit) => selectedIds.includes(unit.id)),
            ...crewUnits,
        ],
        [playerUnits, crewUnits, selectedIds],
    );

    const allUnits = useMemo(() => [...playerUnits, ...crewUnits], [playerUnits, crewUnits]);
    const [focusedId, setFocusedId] = useState<string | null>(
        () => selectedIds[0] ?? playerUnits[0]?.id ?? crewUnits[0]?.id ?? null,
    );

    const focused =
        allUnits.find((unit) => unit.id === focusedId) ??
        stageMembers[0] ??
        allUnits[0] ??
        null;

    const crewLabel = crewUnits.length > 0 ? ` · +${crewUnits.length} crew` : '';

    const cells: ActionBarCell[] = [
        {
            id: 'confirm-squad',
            label: confirmLabel,
            sub: `${selectedIds.length}/${maxSlots} heroes${crewLabel}`,
            icon: confirmIcon,
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: selectedIds.length === 0,
            disabledReason: 'Select at least one hero.',
            onClick: onConfirm,
        },
    ];

    const roleTagOf = (unit: PickerUnit): string | null => {
        if (unit.role === 'npc') return 'NPC';
        if (unit.role === 'escort') return 'ESCORT';
        return null;
    };

    return (
        <Layout
            top={
                <>
                    <Icon source={{ symbol: 'groups', color: 'var(--accent)' }} size="s" />
                    <Typography variant="title" truncate>{title}</Typography>
                    <Typography variant="value" color="gold" className="team-navbar-gold">
                        {selectedIds.length}/{maxSlots}
                    </Typography>
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={cells}
                    back={{
                        label: cancelLabel,
                        wide: true,
                        onClick: onCancel,
                    }}
                />
            }
        >
            <div className="team-fft-shell">
                <TeamFormationStage
                    members={stageMembers}
                    selectedId={focused?.id ?? null}
                    onSelect={(unit) => setFocusedId(unit.id)}
                />

                {focused ? (
                    <section className="team-dossier" aria-label={`${focused.name} overview`}>
                        <div className="team-dossier-head">
                            <div className="team-dossier-identity">
                                <Typography variant="body" color="gold" truncate>
                                    {focused.name}
                                </Typography>
                                <Typography variant="caption" color="muted" truncate>
                                    {focused.jobTitle}
                                    {focused.role === 'player' ? ` · JLv.${focused.jobLevel}` : ''}
                                </Typography>
                            </div>
                            <div className="team-dossier-badges">
                                {roleTagOf(focused) ? (
                                    <span className="team-dossier-tag">
                                        <Typography variant="caption" color="accent2" size="xs">
                                            {roleTagOf(focused)}
                                        </Typography>
                                    </span>
                                ) : null}
                                <span className="team-dossier-tag">
                                    <Typography variant="caption" color="accent2">
                                        {focused.position.toUpperCase()}
                                    </Typography>
                                </span>
                                <Typography variant="caption" color="lv">
                                    Lv.{focused.level}
                                </Typography>
                            </div>
                        </div>

                        <div className="team-dossier-bars">
                            <div className="team-dossier-meter">
                                <div className="team-dossier-meter-head">
                                    <Typography variant="caption" color="muted">HP</Typography>
                                    <Typography variant="caption" color={focused.fainted ? 'danger' : 'hp'}>
                                        {focused.hp}/{focused.totalHp}
                                    </Typography>
                                </div>
                                <Bar
                                    value={focused.hp}
                                    max={focused.totalHp}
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
                                        {focused.mana}/{focused.totalMana}
                                    </Typography>
                                </div>
                                <Bar
                                    value={focused.mana}
                                    max={Math.max(1, focused.totalMana)}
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
                                        {focused[stat.key]}
                                    </Typography>
                                </span>
                            ))}
                        </div>
                    </section>
                ) : null}

                <section className="team-deck" aria-label="Squad units">
                    <div className="team-deck-divider">
                        <Typography variant="caption" color="muted" size="sm">
                            TAP HEROES TO JOIN ({selectedIds.length}/{maxSlots})
                        </Typography>
                        {crewUnits.length > 0 ? (
                            <Typography variant="caption" color="accent2" size="sm">
                                +{crewUnits.length} CREW
                            </Typography>
                        ) : null}
                    </div>

                    {playerUnits.map((unit) => {
                        const inParty = selectedIds.includes(unit.id);
                        return (
                            <UnitTile
                                key={unit.id}
                                member={unit}
                                selected={inParty}
                                badge={inParty ? '✓' : undefined}
                                badgeTone="picked"
                                onSelect={() => {
                                    setFocusedId(unit.id);
                                    onToggleMember(unit.id);
                                }}
                            />
                        );
                    })}

                    {crewUnits.map((unit) => (
                        <UnitTile
                            key={unit.id}
                            member={unit}
                            selected={focused?.id === unit.id}
                            badge={unit.role === 'escort' ? 'ESC' : 'NPC'}
                            badgeTone="crew"
                            onSelect={() => setFocusedId(unit.id)}
                        />
                    ))}
                </section>
            </div>
        </Layout>
    );
}
