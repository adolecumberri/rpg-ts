import { useMemo, useState } from 'react';
import { PLACES_BY_ID, TRAVEL_BAG_TIERS } from '@core';
import type { TravelBagTier, TravelEventDefinition } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Bar } from '../../ui/bars';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions, useSessionRevision } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';
import './MarbleBagsPage.css';

const TIER_SHORT_LABEL: Record<TravelBagTier, string> = {
    common: 'Common',
    rare: 'Rare',
    very_rare: 'Very Rare',
    unique: 'Unique',
};

function placeLabelOf(placeId: string): string {
    return isPlaceId(placeId) ? PLACES_BY_ID[placeId].name : placeId;
}

function effectSummaryOf(event: TravelEventDefinition): string | null {
    const parts: string[] = [];
    if (event.fightId) parts.push(`Fight: ${event.fightId}`);
    if (event.dialogueId) parts.push(`Dialogue: ${event.dialogueId}`);
    if (event.effects?.gold) {
        parts.push(`${event.effects.gold > 0 ? '+' : ''}${event.effects.gold} G`);
    }
    if (event.effects?.cargo?.integrity) {
        const delta = event.effects.cargo.integrity;
        parts.push(`Integrity ${delta > 0 ? '+' : ''}${delta}%`);
    }
    if (event.effects?.cargo?.quantity) {
        const delta = event.effects.cargo.quantity;
        parts.push(`Cargo ${delta > 0 ? '+' : ''}${delta}`);
    }
    for (const item of event.effects?.items ?? []) {
        parts.push(`${item.quantity}× ${item.itemId}`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
}

function kindColorOf(kind: TravelEventDefinition['kind']): 'danger' | 'gold' | 'accent' | 'muted' {
    switch (kind) {
    case 'battle':
        return 'danger';
    case 'treasure':
        return 'gold';
    case 'dialogue':
        return 'accent';
    default:
        return 'muted';
    }
}

/**
 * `/dev/bags`: Live session inspector for the four travel marble bags
 * (`common`, `rare`, `very_rare`, `unique`), showing per-event appearances,
 * remaining marbles, place restrictions, and live draw/reset controls.
 */
export function MarbleBagsPage() {
    const session = useSession();
    const revision = useSessionRevision();
    const { drawFromMarbleBag, resetMarbleBag } = useSessionActions();
    const { navigate } = useNavigation();

    const [selectedTier, setSelectedTier] = useState<TravelBagTier>('common');
    const [placeFilter, setPlaceFilter] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const allSnapshots = useMemo(
        () => session.marbleBagSnapshots(),
        // Re-read whenever live session state mutates.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );

    const scopedSnapshots = useMemo(
        () => (placeFilter ? session.marbleBagSnapshots(placeFilter) : allSnapshots),
        // Re-read whenever live session state or place filter mutates.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision, placeFilter, allSnapshots],
    );

    const placeOptions = useMemo(() => {
        const ids = new Set<string>();
        if (session.currentPlaceId) ids.add(session.currentPlaceId);
        for (const bag of allSnapshots) {
            for (const entry of bag.entries) {
                for (const placeId of entry.item.placeIds ?? []) {
                    ids.add(placeId);
                }
            }
        }
        return Array.from(ids);
    }, [allSnapshots, session.currentPlaceId]);

    const selectedBag = scopedSnapshots.find((bag) => bag.tier === selectedTier) ?? scopedSnapshots[0];
    const totalRemaining = scopedSnapshots.reduce((sum, bag) => sum + bag.remaining, 0);
    const totalAuthored = scopedSnapshots.reduce((sum, bag) => sum + bag.total, 0);
    const activeRun = session.activeTransportRun();
    const activeMission = activeRun ? session.transportMissions.mission(activeRun.missionId) : undefined;

    const handleDraw = () => {
        const drawn = drawFromMarbleBag(selectedTier, placeFilter ?? undefined);
        if (!drawn) {
            setNotice(`${TIER_SHORT_LABEL[selectedTier]} bag is empty for this filter.`);
            return;
        }
        setNotice(`Drew [${TIER_SHORT_LABEL[selectedTier]}]: ${drawn.title} (${drawn.kind})`);
    };

    const handleReset = () => {
        resetMarbleBag(selectedTier);
        setNotice(`${TIER_SHORT_LABEL[selectedTier]} bag reset to full appearances.`);
    };

    const handleBack = () => {
        if (activeRun) {
            navigate({ name: 'map' });
            return;
        }
        const currentPlace = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
        navigate(currentPlace ? { name: 'world', placeId: currentPlace } : { name: 'home' });
    };

    const cells: ActionBarCell[] = [
        {
            id: 'draw-marble',
            label: 'Draw 1',
            sub: TIER_SHORT_LABEL[selectedTier],
            icon: { symbol: 'casino', color: 'var(--gold)' },
            accent: 'gold',
            disabled: !selectedBag || (selectedBag.total === 0),
            disabledReason: 'No events in this bag.',
            onClick: handleDraw,
        },
        {
            id: 'reset-bag',
            label: 'Reset Bag',
            sub: 'Restore marbles',
            icon: { symbol: 'restart_alt', color: 'var(--accent)' },
            onClick: handleReset,
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Marble Bags</Typography>
                    <Icon source={{ symbol: 'casino', color: 'var(--gold)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={`${selectedBag.name} · ${selectedBag.remaining}/${selectedBag.total} marbles`}
                    cells={cells}
                    back={{ label: 'Back', wide: true, onClick: handleBack }}
                />
            }
        >
            <div className="dev-bags-shell">
                <div className="dev-bags-panel">
                    <div className="dev-bags-row">
                        <Typography variant="caption" color="muted">LIVE SESSION CONTEXT</Typography>
                        <Typography variant="caption" color="gold">
                            {totalRemaining}/{totalAuthored} marbles
                        </Typography>
                    </div>
                    <div className="dev-bags-row">
                        <Typography variant="label" color="accent" truncate>
                            {session.currentPlace.name}
                        </Typography>
                        <Typography variant="caption" color="muted">
                            Day {session.calendar.totalDays()}
                        </Typography>
                    </div>
                    {activeMission ? (
                        <Typography variant="caption" color="gold" truncate>
                            Active transport: {activeMission.title}
                        </Typography>
                    ) : null}
                </div>

                {notice ? (
                    <div className="dev-bags-notice" role="status">
                        <Typography variant="label" color="accent">{notice}</Typography>
                    </div>
                ) : null}

                <div className="dev-bags-panel">
                    <Typography variant="caption" color="muted">BAGS</Typography>
                    <div className="dev-bags-tiers">
                        {TRAVEL_BAG_TIERS.map((tier) => {
                            const bag = scopedSnapshots.find((entry) => entry.tier === tier);
                            return (
                                <Button
                                    key={tier}
                                    height="sm"
                                    label={TIER_SHORT_LABEL[tier]}
                                    value={bag ? `${bag.remaining}/${bag.total}` : '0/0'}
                                    selected={selectedTier === tier}
                                    onClick={() => {
                                        setSelectedTier(tier);
                                        setNotice(null);
                                    }}
                                />
                            );
                        })}
                    </div>

                    <Typography variant="caption" color="muted">PLACE FILTER</Typography>
                    <div className="dev-bags-places">
                        <Button
                            height="sm"
                            width="third"
                            label="All"
                            selected={placeFilter === null}
                            onClick={() => setPlaceFilter(null)}
                        />
                        {placeOptions.map((placeId) => (
                            <Button
                                key={placeId}
                                height="sm"
                                width="third"
                                label={placeLabelOf(placeId)}
                                selected={placeFilter === placeId}
                                onClick={() => setPlaceFilter(placeId)}
                            />
                        ))}
                    </div>
                </div>

                <div className="dev-bags-panel">
                    <div className="dev-bags-row">
                        <Typography variant="subtitle" color="gold">{selectedBag.name}</Typography>
                        <Typography variant="caption" color="muted">
                            Odds {selectedBag.dropChancePercent}% · {selectedBag.refill ? 'Auto-refill' : 'No refill'}
                        </Typography>
                    </div>
                    <div className="dev-bags-meta">
                        <Typography variant="caption" color="muted">
                            Remaining: {selectedBag.remaining}/{selectedBag.total}
                        </Typography>
                        <Typography variant="caption" color="muted">
                            Draws: {selectedBag.drawCount}
                        </Typography>
                        <Typography variant="caption" color="muted">
                            Refills: {selectedBag.refillCount}
                        </Typography>
                    </div>

                    {selectedBag.entries.length === 0 ? (
                        <Typography variant="body" color="muted">
                            No events in this bag for the selected place.
                        </Typography>
                    ) : (
                        <div className="dev-bags-list">
                            {selectedBag.entries.map(({ item, authored, remaining }) => {
                                const effectLine = effectSummaryOf(item);
                                const placesText = item.placeIds && item.placeIds.length > 0 ?
                                    item.placeIds.map(placeLabelOf).join(', ') :
                                    'Anywhere';
                                return (
                                    <div
                                        key={item.id}
                                        className={`dev-bags-card${remaining === 0 ? ' dev-bags-card--empty' : ''}`}
                                    >
                                        <div className="dev-bags-row">
                                            <Typography variant="label" color="text" truncate>
                                                {item.title}
                                            </Typography>
                                            <Typography variant="caption" color={kindColorOf(item.kind)}>
                                                {item.kind.toUpperCase()}
                                            </Typography>
                                        </div>

                                        <div className="dev-bags-row">
                                            <Typography
                                                variant="caption"
                                                color={remaining === 0 ? 'danger' : 'gold'}
                                            >
                                                Appearances: {remaining}/{authored}
                                                {remaining === 0 ? ' (Exhausted)' : ''}
                                            </Typography>
                                            <Typography variant="caption" color="muted" truncate>
                                                {placesText}
                                            </Typography>
                                        </div>

                                        <Bar
                                            value={remaining}
                                            max={Math.max(1, authored)}
                                            tone={remaining === 0 ? 'enemy-hp' : 'mana'}
                                            size="md"
                                        />

                                        {effectLine ? (
                                            <Typography variant="caption" color="accent" truncate>
                                                {effectLine}
                                            </Typography>
                                        ) : null}
                                        {item.message ? (
                                            <Typography variant="caption" color="muted">
                                                {item.message}
                                            </Typography>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
}
