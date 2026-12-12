import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { ItemSelector } from '../../components/selectors';
import type { SelectorItem } from '../../components/selectors';
import { Icon } from '../../ui/icons/Icon';
import { useToast } from '../../ui/toast';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import {
    INVENTORY_SECTION_META,
    INVENTORY_SECTIONS,
} from '../../constants/equipment';
import type { InventorySection } from '../../constants/equipment';
import type { ShopModeId } from '../../constants/shop';
import { useSession, useSessionActions } from '../../state/session';
import { useShopView } from '../../state/shop';
import { useNavigation } from '../../router/NavigationProvider';
import './ShopScreen.css';

function firstFilledSection(
    buckets: Record<InventorySection, readonly unknown[]>,
): InventorySection {
    return INVENTORY_SECTIONS.find((section) => buckets[section].length > 0) ?? INVENTORY_SECTIONS[0];
}

/** `/world/:placeId/shop/:shopId`: Buy & Sell shop built on the shared ItemSelector. */
export function ShopScreen() {
    const { placeId = '', shopId = '' } = useParams();
    const session = useSession();
    const { buyShopItem, sellShopItem } = useSessionActions();
    const { showToast } = useToast();
    const view = useShopView(session, placeId, shopId);
    const { navigate } = useNavigation();

    const [mode, setMode] = useState<ShopModeId>('buy');
    const [section, setSection] = useState<InventorySection>(
        () => firstFilledSection(view.buyBySection),
    );
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const buyInSection = view.buyBySection[section];
    const sellInSection = view.sellBySection[section];

    const selectedBuy = mode === 'buy' ?
        (buyInSection.find((row) => row.id === selectedId) ?? buyInSection[0] ?? null) :
        null;
    const selectedSell = mode === 'sell' ?
        (sellInSection.find((row) => row.itemId === selectedId) ?? sellInSection[0] ?? null) :
        null;

    const switchMode = (nextMode: ShopModeId) => {
        if (nextMode === mode) return;
        const nextBuckets = nextMode === 'buy' ? view.buyBySection : view.sellBySection;
        setMode(nextMode);
        if (nextBuckets[section].length === 0) {
            setSection(firstFilledSection(nextBuckets));
        }
        setSelectedId(null);
    };

    const handleBuy = () => {
        if (!selectedBuy || view.closed) return;
        const result = buyShopItem(view.shopId, selectedBuy.entry);
        showToast(result.message, {
            tone: result.ok ? 'gold' : 'danger',
            symbol: result.ok ? 'shopping_bag' : undefined,
        });
    };

    const handleSell = () => {
        if (!selectedSell) return;
        const result = sellShopItem(selectedSell.itemId);
        showToast(result.message, {
            tone: result.ok ? 'gold' : 'danger',
            symbol: result.ok ? 'payments' : undefined,
        });
    };

    const selectorItems: SelectorItem[] = mode === 'buy' ?
        buyInSection.map((row) => ({
            id: row.id,
            key: row.id,
            name: row.name,
            description: row.description,
            icon: row.icon,
            priceLabel: `${row.buyPrice} G`,
            unaffordable: !row.canAfford,
            countLabel: `×${row.owned}`,
            metaLabel: `Owned ${row.owned}`,
            stats: row.stats,
            skills: row.skills,
        })) :
        sellInSection.map((row) => ({
            id: row.itemId,
            key: row.slotId,
            name: row.name,
            description: row.description,
            icon: row.icon,
            priceLabel: `+${row.sellPrice} G`,
            countLabel: `×${row.available}`,
            metaLabel: `Free ${row.available}`,
            stats: row.stats,
            skills: row.skills,
        }));

    const cells: ActionBarCell[] = [
        {
            id: 'mode-buy',
            label: 'Buy',
            sub: `${view.buyRows.length} items`,
            icon: ACTION_ICONS.shop,
            selected: mode === 'buy',
            accent: mode === 'buy' ? 'gold' : undefined,
            slot: 1,
            onClick: () => switchMode('buy'),
        },
        {
            id: 'mode-sell',
            label: 'Sell',
            sub: `${view.sellRows.length} items`,
            icon: { symbol: 'sell', color: 'var(--gold)' },
            selected: mode === 'sell',
            accent: mode === 'sell' ? 'gold' : undefined,
            slot: 2,
            onClick: () => switchMode('sell'),
        },
        mode === 'buy' ? {
            id: 'confirm-buy',
            label: selectedBuy ? `Buy ${selectedBuy.name}` : 'Buy',
            sub: selectedBuy ? `${selectedBuy.buyPrice} G` : 'Select item',
            icon: { symbol: 'shopping_cart_checkout', color: 'var(--gold)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: view.closed || !selectedBuy || !selectedBuy.canAfford,
            disabledReason: view.closed ?
                'Shop is closed.' :
                !selectedBuy ?
                    'Select an item to buy.' :
                    `Need ${selectedBuy.buyPrice} G (you have ${view.gold} G).`,
            onClick: handleBuy,
        } : {
            id: 'confirm-sell',
            label: selectedSell ? `Sell ${selectedSell.name}` : 'Sell',
            sub: selectedSell ? `+${selectedSell.sellPrice} G` : 'Select item',
            icon: { symbol: 'payments', color: 'var(--gold)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: !selectedSell,
            disabledReason: 'No sellable item selected.',
            onClick: handleSell,
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Icon source={ACTION_ICONS.shop} size="s" />
                    <Typography variant="title" truncate>{view.shopName}</Typography>
                    {view.closed ? (
                        <Typography variant="caption" color="danger">Closed</Typography>
                    ) : null}
                    <Typography variant="value" color="gold" className="shop-navbar-gold">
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
                        wide: true,
                        onClick: () => navigate(view.placeId ? { name: 'world', placeId: view.placeId } : { name: 'home' }),
                    }}
                />
            }
        >
            <div className="shop-shell">
                <ItemSelector
                    shop
                    sections={INVENTORY_SECTIONS}
                    sectionMeta={INVENTORY_SECTION_META}
                    activeSection={section}
                    onSectionChange={(next) => {
                        setSection(next);
                        setSelectedId(null);
                    }}
                    items={selectorItems}
                    selectedId={mode === 'buy' ? (selectedBuy?.id ?? null) : (selectedSell?.itemId ?? null)}
                    onSelect={(id) => {
                        setSelectedId(id);
                    }}
                    headerRight={
                        <Typography variant="caption" color="muted">
                            {mode === 'buy' ? 'For sale' : 'Sellable'}
                        </Typography>
                    }
                    emptyText={mode === 'buy' ? 'No items for sale in this section.' : 'No sellable items in this section.'}
                />
                <Outlet />
            </div>
        </Layout>
    );
}
