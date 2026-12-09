import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { RichText } from '../../ui/typography/RichText';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { SHOP_MODES } from '../../constants/shop';
import type { ShopModeId } from '../../constants/shop';
import { useSession, useSessionActions } from '../../state/session';
import { useShopView } from '../../state/shop';
import { useNavigation } from '../../router/NavigationProvider';
import './ShopScreen.css';

/** `/world/:placeId/shop/:shopId`: Buy & Sell shop screen with stats preview. */
export function ShopScreen() {
    const { placeId = '', shopId = '' } = useParams();
    const session = useSession();
    const { buyShopItem, sellShopItem } = useSessionActions();
    const view = useShopView(session, placeId, shopId);
    const { navigate } = useNavigation();

    const [mode, setMode] = useState<ShopModeId>('buy');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const selectedBuy = mode === 'buy' ?
        (view.buyRows.find((row) => row.id === selectedId) ?? view.buyRows[0] ?? null) :
        null;
    const selectedSell = mode === 'sell' ?
        (view.sellRows.find((row) => row.itemId === selectedId) ?? view.sellRows[0] ?? null) :
        null;

    const handleBuy = () => {
        if (!selectedBuy || view.closed) return;
        const result = buyShopItem(view.shopId, selectedBuy.entry);
        setFeedback(result.message);
    };

    const handleSell = () => {
        if (!selectedSell) return;
        const result = sellShopItem(selectedSell.itemId);
        setFeedback(result.message);
    };

    const cells: ActionBarCell[] = mode === 'buy' ? [
        {
            id: 'buy',
            label: 'Buy',
            sub: selectedBuy ? `${selectedBuy.buyPrice} G` : 'Select item',
            icon: ACTION_ICONS.shop,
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
        },
    ] : [
        {
            id: 'sell',
            label: 'Sell',
            sub: selectedSell ? `+${selectedSell.sellPrice} G` : 'Select item',
            icon: { symbol: 'sell', color: 'var(--gold)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: !selectedSell,
            disabledReason: 'No sellable item selected.',
            onClick: handleSell,
        },
    ];

    const detail = selectedBuy ?? selectedSell;

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{view.shopName}</Typography>
                    <Icon source={ACTION_ICONS.shop} size="s" />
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
                <div className="shop-summary-bar">
                    <Typography variant="caption" color="muted" truncate>
                        {view.placeName}{view.closed ? ' · Closed' : ''}
                    </Typography>
                    <Typography variant="value" color="gold">{view.gold} G</Typography>
                </div>

                <div className="shop-modes">
                    {SHOP_MODES.map((entry) => (
                        <Button
                            key={entry.id}
                            height="sm"
                            label={entry.label}
                            value={entry.id === 'buy' ? view.buyRows.length : view.sellRows.length}
                            selected={mode === entry.id}
                            onClick={() => {
                                setMode(entry.id);
                                setSelectedId(null);
                                setFeedback(null);
                            }}
                        />
                    ))}
                </div>

                {feedback ? (
                    <div className="shop-notice" role="status">
                        <Typography variant="label" color="accent">{feedback}</Typography>
                    </div>
                ) : null}

                <div className="shop-panel">
                    {mode === 'buy' ? (
                        view.buyRows.length === 0 ? (
                            <Typography variant="caption" color="muted">No items for sale.</Typography>
                        ) : (
                            view.buyRows.map((row) => {
                                const classes = [
                                    'shop-row',
                                    selectedBuy?.id === row.id && 'shop-row--selected',
                                    !row.canAfford && 'shop-row--unaffordable',
                                ].filter(Boolean).join(' ');
                                return (
                                    <button
                                        key={row.id}
                                        type="button"
                                        className={classes}
                                        onClick={() => {
                                            setSelectedId(row.id);
                                            setFeedback(null);
                                        }}
                                    >
                                        <Icon id={row.icon} size="s" />
                                        <Typography variant="label" color="text" truncate>{row.name}</Typography>
                                        <Typography
                                            variant="value"
                                            color={row.canAfford ? 'gold' : 'danger'}
                                            className="shop-num"
                                        >
                                            {row.buyPrice} G
                                        </Typography>
                                        <Typography variant="caption" color="muted" className="shop-num">
                                            ×{row.owned}
                                        </Typography>
                                    </button>
                                );
                            })
                        )
                    ) : view.sellRows.length === 0 ? (
                        <Typography variant="caption" color="muted">No items to sell.</Typography>
                    ) : (
                        view.sellRows.map((row) => (
                            <button
                                key={row.slotId}
                                type="button"
                                className={`shop-row${selectedSell?.itemId === row.itemId ? ' shop-row--selected' : ''}`}
                                onClick={() => {
                                    setSelectedId(row.itemId);
                                    setFeedback(null);
                                }}
                            >
                                <Icon id={row.icon} size="s" />
                                <Typography variant="label" color="text" truncate>{row.name}</Typography>
                                <Typography variant="value" color="gold" className="shop-num">
                                    +{row.sellPrice} G
                                </Typography>
                                <Typography variant="caption" color="muted" className="shop-num">
                                    ×{row.available}
                                </Typography>
                            </button>
                        ))
                    )}
                </div>

                {detail ? (
                    <div className="shop-panel">
                        <Typography variant="subtitle" color="accent">{detail.name}</Typography>
                        {detail.description ? (
                            <RichText text={detail.description} />
                        ) : null}
                        {detail.stats.filter((stat) => stat.value !== '').map((stat) => (
                            <div key={stat.key} className="shop-stat-row">
                                <span className="shop-stat-label">
                                    <Icon id={stat.icon} size="s" />
                                    <Typography variant="caption" color="muted">{stat.label}</Typography>
                                </span>
                                <Typography variant="value" color="heal">{stat.value}</Typography>
                            </div>
                        ))}
                        {detail.skills.map((skill) => (
                            <div key={skill.name} className="shop-stat-row">
                                <Typography variant="caption" color="accent">{skill.name}</Typography>
                                <Typography variant="caption" color="muted" truncate>{skill.description}</Typography>
                            </div>
                        ))}
                    </div>
                ) : null}

                <Outlet />
            </div>
        </Layout>
    );
}
