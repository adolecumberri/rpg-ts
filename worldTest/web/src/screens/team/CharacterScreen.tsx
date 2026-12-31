import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { resolveCharacterPosition, tauntSharesOf } from '@core';
import type { EquipmentSection, EquipmentSlot } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { ItemSelector } from '../../components/selectors';
import type { SelectorItem } from '../../components/selectors';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { useToast } from '../../ui/toast';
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
    const { equipItem, unequipItem } = useSessionActions();
    const { showToast } = useToast();
    const { navigate } = useNavigation();

    const [activeHole, setActiveHole] = useState<{ slot: EquipmentSlot; index: number } | null>(null);
    const [section, setSection] = useState<EquipmentSection>('espadas');
    const [pickedItemId, setPickedItemId] = useState<string | null>(null);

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
    const resolvedRow = resolveCharacterPosition(view.character);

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
        const result = equipItem(view.character.id, pickedCandidate.item.id, activeHole.slot, activeHole.index);
        if (result.ok) {
            showToast(`Equipped ${pickedCandidate.item.name}.`, { tone: 'gold', symbol: 'shield' });
            setPickedItemId(null);
            setActiveHole(null);
        } else {
            showToast(equipMessageOf(result.code) || result.message, { tone: 'danger' });
        }
    };

    const handleUnequip = () => {
        if (!activeHole) return;
        const result = unequipItem(view.character.id, activeHole.slot, activeHole.index);
        if (result.ok) {
            showToast('Item unequipped.', { tone: 'accent', symbol: 'remove_circle_outline' });
            setActiveHole(null);
        } else {
            showToast(equipMessageOf(result.code) || result.message, { tone: 'danger' });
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
                        }}
                        items={selectorItems}
                        selectedId={pickedItemId}
                        onSelect={(id) => {
                            setPickedItemId(id);
                        }}
                        headerRight={
                            <Typography variant="caption" color="accent">
                                {currentHole?.slotLabel ?? activeHole.slot}
                            </Typography>
                        }
                    />
                ) : (
                    <>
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
                                    {view.affinityTitle ? (
                                        <Typography variant="caption" color="lv">
                                            {view.affinityTitle} · ALv.{view.affinityLevel}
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

                            <div className="team-card-row">
                                <Typography variant="caption" color="muted">
                                    ROW · {resolvedRow.reason}
                                </Typography>
                                {aggroPercent !== null ? (
                                    <Typography variant="caption" color="muted">
                                        AGGRO {aggroPercent}%
                                    </Typography>
                                ) : null}
                            </div>
                            <div className="team-formation-grid" aria-label={`Formation row: ${view.position}`}>
                                {FORMATION_ROWS.map((row) => {
                                    const isCurrent = view.position === row.id;
                                    return (
                                        <div
                                            key={row.id}
                                            className={`team-formation-slot${isCurrent ? ' team-formation-slot--active' : ''}`}
                                        >
                                            <Typography variant="caption" color={isCurrent ? 'gold' : 'muted'}>
                                                {row.label}
                                            </Typography>
                                            <Typography variant="caption" color={isCurrent ? 'accent' : 'muted'} size="xs">
                                                {row.taunt}
                                            </Typography>
                                        </div>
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
                                            label={hole.item?.name ?? hole.disabledLabel ?? 'Empty'}
                                            sublabel={hole.slotLabel}
                                            iconNode={<Icon id={hole.icon} size="l" />}
                                            disabled={hole.disabled}
                                            title={hole.disabled ? 'Occupied by a two-handed weapon' : undefined}
                                            onClick={() => {
                                                if (hole.disabled) return;
                                                setActiveHole({ slot: hole.slot, index: hole.index });
                                                setPickedItemId(null);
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
                                            <Typography
                                                variant="value"
                                                style={{ '--typo-color': row.colorVar } as CSSProperties}
                                            >
                                                {row.value}
                                            </Typography>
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
