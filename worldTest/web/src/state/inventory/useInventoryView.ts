import { useMemo } from 'react';
import type { Character } from '@rpg';
import { defaultSlotForItem } from '@core';
import type { EquipmentSlot, WorldItem, WorldSession } from '@core';
import { EQUIPMENT_SECTIONS } from '../../constants/equipment';
import type { InventorySection } from '../../constants/equipment';
import type { IconId } from '../../ui/icons/Icon';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';
import { statsOfItems } from '../team/equipmentStats';
import type { StatRowView } from '../team/equipmentStats';

export type InventoryItemRowView = {
    slotId: string;
    item: WorldItem;
    icon: IconId;
    section: InventorySection;
    available: number;
    inUse: number;
    total: number;
    usable: boolean;
    equippable: boolean;
    stats: readonly StatRowView[];
    skills: readonly { name: string; description: string }[];
};

export type InventoryView = {
    placeId: PlaceId | undefined;
    gold: number;
    bySection: Record<InventorySection, readonly InventoryItemRowView[]>;
    activeParty: readonly Character[];
    defaultSlotOf: (character: Character, item: WorldItem) => EquipmentSlot | undefined;
};

const EQUIPMENT_SECTION_SET = new Set<string>(EQUIPMENT_SECTIONS);

function sectionForItem(item: WorldItem): InventorySection {
    const raw = item.definition.section;
    return raw && EQUIPMENT_SECTION_SET.has(raw) ? raw : 'otros';
}

export function inventoryViewOf(session: WorldSession): InventoryView {
    const placeId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    const bySection: Record<InventorySection, InventoryItemRowView[]> = {
        espadas: [],
        varas: [],
        arcos: [],
        cascos: [],
        ropa: [],
        escudos: [],
        accesorios: [],
        otros: [],
    };

    const slots = session.team.inventory
        .getAllItems()
        .filter((slot) => slot.totalQuantity > 0);

    for (const slot of slots) {
        const item = slot.item as WorldItem;
        const section = sectionForItem(item);
        bySection[section].push({
            slotId: slot.id,
            item,
            icon: item.definition.icon ?? 'default',
            section,
            available: slot.quantity,
            inUse: Math.max(0, slot.totalQuantity - slot.quantity),
            total: slot.totalQuantity,
            usable: typeof item.definition.onUse === 'function',
            equippable: Boolean(item.definition.equipmentType),
            stats: statsOfItems([item]),
            skills: item.definition.skills ?? [],
        });
    }

    return {
        placeId,
        gold: session.team.gold,
        bySection,
        activeParty: session.roster.activeCharacters(),
        defaultSlotOf: (character, item) => defaultSlotForItem(character, item) ?? undefined,
    };
}

/** Reactive read model for `/inventory`. */
export function useInventoryView(session: WorldSession): InventoryView {
    const revision = useSessionRevision();
    return useMemo(
        () => inventoryViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}
