import { useMemo } from 'react';
import { PLACES_BY_ID } from '@core';
import type { ShopEntry, WorldItem, WorldSession } from '@core';
import { INVENTORY_SECTIONS } from '../../constants/equipment';
import type { InventorySection } from '../../constants/equipment';
import type { IconId } from '../../ui/icons/Icon';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';
import { statsOfItems } from '../team/equipmentStats';
import type { StatRowView } from '../team/equipmentStats';

export type ShopBuyRowView = {
    id: string;
    entry: ShopEntry;
    section: InventorySection;
    name: string;
    description?: string;
    icon: IconId;
    buyPrice: number;
    owned: number;
    canAfford: boolean;
    stats: readonly StatRowView[];
    skills: readonly { name: string; description: string }[];
};

export type ShopSellRowView = {
    slotId: string;
    itemId: string;
    section: InventorySection;
    name: string;
    description?: string;
    icon: IconId;
    available: number;
    sellPrice: number;
    stats: readonly StatRowView[];
    skills: readonly { name: string; description: string }[];
};

export type ShopView = {
    placeId: PlaceId | undefined;
    placeName: string;
    shopId: string;
    shopName: string;
    closed: boolean;
    gold: number;
    buyRows: readonly ShopBuyRowView[];
    sellRows: readonly ShopSellRowView[];
    buyBySection: Record<InventorySection, readonly ShopBuyRowView[]>;
    sellBySection: Record<InventorySection, readonly ShopSellRowView[]>;
};

function emptyBuckets<T>(): Record<InventorySection, T[]> {
    return {
        espadas: [],
        varas: [],
        arcos: [],
        cascos: [],
        ropa: [],
        escudos: [],
        accesorios: [],
        otros: [],
    };
}

function sectionOfItem(item: WorldItem): InventorySection {
    const raw = item.definition.section;
    if (raw && (INVENTORY_SECTIONS as readonly string[]).includes(raw)) {
        return raw as InventorySection;
    }
    return 'otros';
}

export function shopViewOf(
    session: WorldSession,
    rawPlaceId: string,
    shopId: string,
): ShopView {
    const placeId = isPlaceId(rawPlaceId) ? rawPlaceId : undefined;
    const place = placeId ? PLACES_BY_ID[placeId] : undefined;
    const shopAction = place?.actions.find(
        (action) => action.kind === 'shop' && (action.shopId ?? action.id) === shopId,
    );

    const gold = session.team.gold;
    const closed = session.shopClosed(shopId);

    const buyBySection = emptyBuckets<ShopBuyRowView>();
    const buyRows: ShopBuyRowView[] = session.shopEntries(shopId).map((entry) => {
        const item = entry.item as WorldItem;
        const owned = session.team.inventory.getItemSlotByItemId(item.id)?.totalQuantity ?? 0;
        const section = sectionOfItem(item);
        const row: ShopBuyRowView = {
            id: item.id,
            entry,
            section,
            name: item.name,
            description: item.description,
            icon: item.definition.icon ?? 'default',
            buyPrice: entry.buyPrice,
            owned,
            canAfford: gold >= entry.buyPrice,
            stats: statsOfItems([item]),
            skills: item.definition.skills ?? [],
        };
        buyBySection[section].push(row);
        return row;
    });

    const sellBySection = emptyBuckets<ShopSellRowView>();
    const sellRows: ShopSellRowView[] = session.team.inventory
        .getAllItems()
        .filter((slot) => slot.quantity > 0)
        .map((slot) => {
            const item = slot.item as WorldItem;
            const section = sectionOfItem(item);
            const row: ShopSellRowView = {
                slotId: slot.id,
                itemId: item.id,
                section,
                name: item.name,
                description: item.description,
                icon: item.definition.icon ?? 'default',
                available: slot.quantity,
                sellPrice: item.sellValue,
                stats: statsOfItems([item]),
                skills: item.definition.skills ?? [],
            };
            sellBySection[section].push(row);
            return row;
        });

    return {
        placeId,
        placeName: place?.name ?? rawPlaceId,
        shopId,
        shopName: shopAction?.label ?? 'Shop',
        closed,
        gold,
        buyRows,
        sellRows,
        buyBySection,
        sellBySection,
    };
}

/** Reactive read model for `/world/:placeId/shop/:shopId`. */
export function useShopView(
    session: WorldSession,
    placeId: string,
    shopId: string,
): ShopView {
    const revision = useSessionRevision();
    return useMemo(
        () => shopViewOf(session, placeId, shopId),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, placeId, shopId, revision],
    );
}
