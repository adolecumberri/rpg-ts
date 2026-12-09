import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { MAX_UNITS_PER_ROW, rowCountOf, tauntSharesOf } from '@core';
import type { EquipmentSection, EquipmentSlot } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { ItemSelector } from '../../components/selectors';
import type { SelectorItem } from '../../components/selectors';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import {
    EQUIPMENT_SECTION_META,
    EQUIPMENT_SECTIONS,
    equipMessageOf,
} from '../../constants/equipment';
import { FORMATION_ROWS } from '../../constants/stats';
import { useSession, useSessionActions } from '../../state/session';
import { useCharacterView } from '../../state/team';
import type { LoadoutHoleView } from '../../state/team';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';

/** `/team/:characterId`: character sheet, formation row, 50/50 equipment + stats, and shared ItemSelector. */
export function CharacterScreen() {
    const { characterId = '' } = useParams();
    const session = useSession();
    const { equipItem, unequipItem, setCharacterPosition } = useSessionActions();
    const { navigate } = useNavigation();

    const [activeHole, setActiveHole] = useState<{ slot: EquipmentSlot; index: number } | null>(null);
    const [section, setSection] = useState<EquipmentSection>('espadas');
    const [pickedItemId, setPickedItemId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const view = useCharacterView(session, characterId, activeHole?.slot);

    if (!view) {
        return (
            <Layout
                top={<Typography variant="title">Character</Typography>}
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

    const activeTeam = session.team.getAll();
    const isActiveMember = Boolean(session.team.getCharacter(view.character.id));
    const aggroShares = tauntSharesOf(activeTeam);
    const aggroPercent = isActiveMember ? aggroShares.get(view.character.id) ?? 0 : null;

    const candidates = view.candidatesBySection[section];
    const pickedCandidate = candidates.find((entry) => entry.item.id === pickedItemId) ?? null;
    const currentHole: LoadoutHoleView | undefined = activeHole ?
        view.holes.find((hole) => hole.slot === activeHole.slot && hole.index === activeHole.index) :
        undefined;

    const selectorItems: SelectorItem[] = candidates.map((entry) => ({
        id: entry.item.id,
        key: entry.slotId,
        name: entry.item.name,
        description: entry.item.description,
        icon: entry.icon,
        countLabel: `${entry.available}/${entry.total}`,
        disabled: Boolean(entry.refusal) || entry.available <= 0,
        disabledReason: entry.refusal ? equipMessageOf(entry.refusal) : undefined,
        stats: entry.statPreview,
        skills: entry.skills,
    }));

    const handleEquip = () => {
        if (!activeHole || !pickedCandidate) return;
        const result = equipItem(view.character.id, pickedCandidate.item.id, activeHole.slot);
        setFeedback(result.ok ? `Equipped ${pickedCandidate.item.name}.` : equipMessageOf(result.code) || result.message);
        if (result.ok) {
            setPickedItemId(null);
            setActiveHole(null);
        }
    };

    const handleUnequip = () => {
        if (!activeHole) return;
        const result = unequipItem(view.character.id, activeHole.slot, activeHole.index);
        setFeedback(result.ok ? 'Item unequipped.' : equipMessageOf(result.code) || result.message);
        if (result.ok) {
            setActiveHole(null);
        }
    };

    const actionCells: ActionBarCell[] = activeHole ? [
        {
            id: 'equip-confirm',
            label: 'Equip',
            sub: pickedCandidate?.item.name ?? 'Select item',
            icon: { symbol: 'check', color: 'var(--accent)' },
            accent: 'gold',
            disabled: !pickedCandidate || Boolean(pickedCandidate.refusal) || pickedCandidate.available <= 0,
            disabledReason: !pickedCandidate ?
                'Select an item first.' :
                pickedCandidate.refusal ?
                    equipMessageOf(pickedCandidate.refusal) :
                    'No unequipped copies left.',
            onClick: handleEquip,
        },
        {
            id: 'unequip',
            label: 'Unequip',
            sub: currentHole?.item?.name ?? 'Empty',
            icon: { symbol: 'remove_circle_outline', color: 'var(--danger)' },
            accent: 'danger',
            disabled: !currentHole?.item,
            disabledReason: 'Nothing equipped in this slot.',
            onClick: handleUnequip,
        },
    ] : [
        {
            id: 'jobs',
            label: 'Jobs',
            sub: view.jobTitle,
            icon: { symbol: 'work', color: 'var(--accent)' },
            onClick: () => navigate({ name: 'jobs', characterId: view.character.id }),
        },
        {
            id: 'skills',
            label: 'Skills',
            sub: view.secondaryJobTitle ?? 'Kit & passives',
            badge: view.pendingPicks > 0 ? `↑${view.pendingPicks}` : undefined,
            icon: { symbol: 'auto_awesome', color: 'var(--accent)' },
            onClick: () => navigate({ name: 'skills', characterId: view.character.id }),
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{view.character.name}</Typography>
                    <Typography variant="caption" color="lv">Lv.{view.level}</Typography>
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={activeHole ? `Equip: ${currentHole?.slotLabel ?? activeHole.slot}` : undefined}
                    cells={actionCells}
                    back={{
                        label: 'Back',
                        onClick: activeHole ?
                            () => {
                                setActiveHole(null);
                                setPickedItemId(null);
                            } :
                            () => navigate({ name: 'team' }),
                    }}
                />
            }
        >
            <div className="team-shell">
                {activeHole ? (
                    <ItemSelector
                        sections={EQUIPMENT_SECTIONS}
                        sectionMeta={EQUIPMENT_SECTION_META}
                        activeSection={section}
                        onSectionChange={(next) => {
                            setSection(next);
                            setPickedItemId(null);
                            setFeedback(null);
                        }}
                        items={selectorItems}
                        selectedId={pickedItemId}
                        onSelect={(id) => {
                            setPickedItemId(id);
                            setFeedback(null);
                        }}
                        headerRight={
                            <Typography variant="caption" color="accent">
                                {currentHole?.slotLabel ?? activeHole.slot}
                            </Typography>
                        }
                        feedback={feedback}
                    />
                ) : (
                    <>
                        {feedback ? (
                            <div className="team-notice" role="status">
                                <Typography variant="label" color="accent">{feedback}</Typography>
                            </div>
                        ) : null}

                        <div className="team-panel">
                            <div className="team-card-row">
                                <img
                                    className="team-portrait team-portrait--lg"
                                    src={view.portraitUrl}
                                    alt={view.character.name}
                                />
                                <div className="team-card-body">
                                    <Typography variant="subtitle" color="accent">
                                        {view.jobTitle} · JLv.{view.jobLevel}
                                    </Typography>
                                    {view.secondaryJobTitle ? (
                                        <Typography variant="caption" color="accent2">
                                            Sub: {view.secondaryJobTitle}
                                        </Typography>
                                    ) : null}
                                    <Typography variant="caption" color="hp">
                                        HP {view.hp}/{view.totalHp}
                                    </Typography>
                                    <Typography variant="caption" color="xp">
                                        MP {view.mana}/{view.totalMana} · XP {view.xp}/{view.nextLevelXp}
                                    </Typography>
                                </div>
                            </div>

                            <Typography variant="caption" color="muted">
                                FORMATION ROW{aggroPercent !== null ? ` · AGGRO ${aggroPercent}%` : ''}
                            </Typography>
                            <div className="team-formation-grid">
                                {FORMATION_ROWS.map((row) => {
                                    const occupied = rowCountOf(activeTeam, row.id);
                                    const isCurrent = view.position === row.id;
                                    const isFull = isActiveMember && !isCurrent && occupied >= MAX_UNITS_PER_ROW;
                                    return (
                                        <Button
                                            key={row.id}
                                            height="sm"
                                            label={row.label}
                                            sublabel={`${occupied}/${MAX_UNITS_PER_ROW}`}
                                            value={row.taunt}
                                            selected={isCurrent}
                                            disabled={isFull}
                                            title={isFull ? `Row full (${MAX_UNITS_PER_ROW}/${MAX_UNITS_PER_ROW})` : undefined}
                                            onClick={() => {
                                                const ok = setCharacterPosition(view.character.id, row.id);
                                                if (!ok) {
                                                    setFeedback(`Row full (max ${MAX_UNITS_PER_ROW} per row).`);
                                                } else {
                                                    setFeedback(null);
                                                }
                                            }}
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        <div className="character-split">
                            <div className="team-panel">
                                <Typography variant="caption" color="muted">EQUIPMENT</Typography>
                                <div className="team-list">
                                    {view.holes.map((hole) => (
                                        <Button
                                            key={hole.key}
                                            height="sm"
                                            label={hole.item?.name ?? 'Empty'}
                                            sublabel={hole.slotLabel}
                                            iconNode={<Icon id={hole.icon} size="s" />}
                                            onClick={() => {
                                                setActiveHole({ slot: hole.slot, index: hole.index });
                                                setPickedItemId(null);
                                                setFeedback(null);
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="team-panel">
                                <Typography variant="caption" color="muted">STATS</Typography>
                                <div className="team-stats-grid">
                                    {view.stats.map((row) => (
                                        <div key={row.key} className="team-stat-row">
                                            <span className="team-stat-label">
                                                <Icon id={row.icon} size="s" />
                                                <Typography variant="label" color="text" truncate>
                                                    {row.label}
                                                </Typography>
                                            </span>
                                            <Typography variant="value" color="accent">{row.value}</Typography>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </>
                )}

                <Outlet />
            </div>
        </Layout>
    );
}
