import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Character } from '@rpg';
import { buildTransportCrew } from '@core';
import type { TransportMissionDefinition } from '@core/missions/transport/types';
import { Layout } from '../layout/Layout';
import { ActionBar } from '../actionBar/ActionBar';
import type { ActionBarCell } from '../actionBar/ActionBar';
import { TeamFormationStage } from '../team/TeamFormationStage';
import { UnitTile } from '../team/UnitTile';
import { TEAM_DOSSIER_STATS } from '../../constants/stats';
import { rosterMemberViewOf } from '../../state/team';
import type { RosterMemberView } from '../../state/team';
import { Bar } from '../../ui/bars';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import '../team/Team.css';
import '../team/TeamRoster.css';

type PartyUnitRole = 'player' | 'npc' | 'escort';

type PickerUnit = RosterMemberView & {
    role: PartyUnitRole;
};

/**
 * Full-screen FFT-style temporary party picker for transport / escort runs.
 * Uses the exact same core `buildTransportCrew(mission)` factory and
 * `rosterMemberViewOf` mapper as combat and `/team` — zero duplicate defaults.
 */
export function TransportPartyPickerView({
    mission,
    teamMembers,
    playerSlots,
    selectedIds,
    onToggleMember,
    onConfirm,
    onCancel,
}: {
    mission: TransportMissionDefinition;
    teamMembers: readonly Character[];
    playerSlots: number;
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
        () => buildTransportCrew(mission).map((member) => ({
            ...rosterMemberViewOf(
                member.character,
                true,
                member.owner === 'escort' ? 'Escort' : 'Caravan Guard',
            ),
            role: member.owner === 'escort' ? 'escort' : 'npc',
        })),
        [mission],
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
            id: 'start-run',
            label: 'Start Run',
            sub: `${selectedIds.length}/${playerSlots} heroes${crewLabel}`,
            icon: { symbol: 'play_arrow', color: 'var(--gold)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: selectedIds.length === 0,
            disabledReason: 'Select at least one hero for the run.',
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
                    <Typography variant="title" truncate>Party Select</Typography>
                    <Typography variant="value" color="gold" className="team-navbar-gold">
                        {selectedIds.length}/{playerSlots}
                    </Typography>
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={cells}
                    back={{
                        label: 'Cancel',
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

                <section className="team-deck" aria-label="Temporary party units">
                    <div className="team-deck-divider">
                        <Typography variant="caption" color="muted" size="sm">
                            TAP HEROES TO JOIN ({selectedIds.length}/{playerSlots})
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
