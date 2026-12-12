import { useState } from 'react';
import { Outlet } from 'react-router-dom';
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
    equipMessageOf,
    INVENTORY_SECTION_META,
    INVENTORY_SECTIONS,
} from '../../constants/equipment';
import type { InventorySection } from '../../constants/equipment';
import { useSession, useSessionActions } from '../../state/session';
import { useInventoryView } from '../../state/inventory';
import { useNavigation } from '../../router/NavigationProvider';
import '../../components/team/Team.css';

type TargetAction = 'use' | 'equip';

/** `/inventory`: shared ItemSelector over all inventory sections with Use / Equip target modal. */
export function InventoryScreen() {
    const session = useSession();
    const { consumeInventoryItem, equipItem } = useSessionActions();
    const { showToast } = useToast();
    const view = useInventoryView(session);
    const { navigate } = useNavigation();

    const [section, setSection] = useState<InventorySection>('espadas');
    const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
    const [pickingFor, setPickingFor] = useState<TargetAction | null>(null);

    const rows = view.bySection[section];
    const selected = rows.find((row) => row.item.id === selectedItemId) ?? rows[0] ?? null;

    const selectorItems: SelectorItem[] = rows.map((row) => ({
        id: row.item.id,
        key: row.slotId,
        name: row.item.name,
        description: row.item.description,
        icon: row.icon,
        countLabel: `${row.available}/${row.total}`,
        metaLabel: `Equipped ${row.inUse} · Free ${row.available}`,
        stats: row.stats,
        skills: row.skills,
    }));

    const handleTargetPick = (characterId: string, characterName: string) => {
        if (!selected || !pickingFor) return;
        if (pickingFor === 'use') {
            const ok = consumeInventoryItem(selected.item.id, characterId);
            showToast(
                ok ? `Used ${selected.item.name} on ${characterName}.` : 'Could not use this item.',
                { tone: ok ? 'gold' : 'danger', symbol: ok ? 'healing' : undefined },
            );
            setPickingFor(null);
            return;
        }
        const character = view.activeParty.find((entry) => entry.id === characterId);
        const slot = character ? view.defaultSlotOf(character, selected.item) : undefined;
        if (!slot) {
            showToast('No valid equipment slot for this item.', { tone: 'danger' });
            setPickingFor(null);
            return;
        }
        const result = equipItem(characterId, selected.item.id, slot);
        showToast(
            result.ok ?
                `Equipped ${selected.item.name} on ${characterName}.` :
                equipMessageOf(result.code) || result.message,
            { tone: result.ok ? 'gold' : 'danger', symbol: result.ok ? 'shield' : undefined },
        );
        setPickingFor(null);
    };

    const actionCells: ActionBarCell[] = selected ? [
        {
            id: 'use-item',
            label: 'Use',
            sub: selected.usable ? 'Pick target' : 'Not usable',
            icon: { symbol: 'healing', color: 'var(--heal)' },
            accent: 'heal',
            disabled: !selected.usable || selected.available <= 0 || view.activeParty.length === 0,
            disabledReason: !selected.usable ? 'This item cannot be used directly.' : 'No copies available.',
            onClick: () => setPickingFor('use'),
        },
        {
            id: 'equip-item',
            label: 'Equip',
            sub: selected.equippable ? 'Pick ally' : 'Not gear',
            icon: { symbol: 'shield', color: 'var(--accent)' },
            accent: 'gold',
            disabled: !selected.equippable || selected.available <= 0 || view.activeParty.length === 0,
            disabledReason: !selected.equippable ? 'This item is not equippable.' : 'All copies are equipped.',
            onClick: () => setPickingFor('equip'),
        },
    ] : [];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Inventory</Typography>
                    <Icon source={{ symbol: 'inventory_2', color: 'var(--accent)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={actionCells}
                    back={{
                        label: 'Back',
                        wide: actionCells.length === 0,
                        onClick: () => navigate({ name: 'team' }),
                    }}
                />
            }
        >
            <div className="team-shell">
                <ItemSelector
                    sections={INVENTORY_SECTIONS}
                    sectionMeta={INVENTORY_SECTION_META}
                    activeSection={section}
                    onSectionChange={(next) => {
                        setSection(next);
                        setSelectedItemId(null);
                    }}
                    items={selectorItems}
                    selectedId={selected?.item.id ?? null}
                    onSelect={(id) => {
                        setSelectedItemId(id);
                    }}
                    headerRight={<Typography variant="value" color="gold">{view.gold} G</Typography>}
                />
                <Outlet />
            </div>

            {pickingFor && selected ? (
                <div className="team-modal-overlay" role="dialog" aria-modal="true" aria-label="Choose target">
                    <div className="team-modal">
                        <Typography variant="title" color="accent">
                            {pickingFor === 'use' ? `Use ${selected.item.name}` : `Equip ${selected.item.name}`}
                        </Typography>
                        <div className="team-list">
                            {view.activeParty.map((character) => (
                                <Button
                                    key={character.id}
                                    height="sm"
                                    label={character.name}
                                    sublabel={`HP ${character.stats.hp}/${character.stats.totalHp}`}
                                    onClick={() => handleTargetPick(character.id, character.name)}
                                />
                            ))}
                        </div>
                        <Button label="Cancel" height="sm" onClick={() => setPickingFor(null)} />
                    </div>
                </div>
            ) : null}
        </Layout>
    );
}
