import { getFight, ITEMS } from '@core';
import type { ItemId, TravelBagTier } from '@core';
import type { TransportStepOutcome } from '@core/missions/transport/types';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import type { IconId } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import type { TypographyColor } from '../../ui/typography/Typography';

const RARITY_LABEL: Record<TravelBagTier, string> = {
    common: 'COMMON',
    rare: 'RARE',
    very_rare: 'VERY RARE',
    unique: 'UNIQUE',
};

const RARITY_COLOR: Record<TravelBagTier, TypographyColor> = {
    common: 'muted',
    rare: 'accent2',
    very_rare: 'gold',
    unique: 'accent',
};

function itemMetaOf(itemId: ItemId): { name: string; icon: IconId } {
    const entry = ITEMS[itemId];
    return {
        name: entry?.name ?? itemId,
        icon: (entry?.icon ?? 'default') as IconId,
    };
}

function enemiesPreviewOf(fightId?: string): string[] {
    if (!fightId) return [];
    const fight = getFight(fightId);
    if (!fight) return [];
    const counts = new Map<string, { name: string; level: number; count: number }>();
    for (const enemy of fight.enemies()) {
        const key = `${enemy.name}:${enemy.experience.level}`;
        const existing = counts.get(key);
        if (existing) existing.count += 1;
        else counts.set(key, { name: enemy.name, level: enemy.experience.level, count: 1 });
    }
    return Array.from(counts.values()).map((entry) => (
        entry.count > 1 ?
            `${entry.count}× ${entry.name} (Lv.${entry.level})` :
            `${entry.name} (Lv.${entry.level})`
    ));
}

/**
 * Pausing road-event pop-up shown during locked caravan travel so the player
 * can see exactly what they found, lost, or are about to fight before continuing.
 */
export function TravelEventModal({
    outcome,
    onContinue,
    onFight,
}: {
    outcome: TransportStepOutcome;
    onContinue: () => void;
    onFight: () => void;
}) {
    const isBattle = outcome.kind === 'battle';
    const isHazard = outcome.kind === 'hazard';
    const enemies = isBattle ? enemiesPreviewOf(outcome.fightId) : [];

    const iconSymbol = isBattle ?
        'swords' :
        isHazard ?
            'warning' :
            outcome.kind === 'treasure' ?
                'inventory_2' :
                'explore';
    const iconColor = isBattle || isHazard ?
        'var(--danger)' :
        outcome.kind === 'treasure' ?
            'var(--gold)' :
            'var(--accent)';
    const titleColor: TypographyColor = isBattle || isHazard ? 'danger' : 'gold';

    const hasRewards = Boolean(
        outcome.gold ||
        (outcome.items && outcome.items.length > 0) ||
        outcome.cargo?.integrity ||
        outcome.cargo?.quantity,
    );

    return (
        <div
            className="map-travel-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={outcome.title}
        >
            <div className="map-travel-modal">
                <div className="map-event-head">
                    <span className="map-event-title">
                        <Icon source={{ symbol: iconSymbol, color: iconColor }} size="s" />
                        <Typography variant="title" color={titleColor} size="md" truncate>
                            {outcome.title}
                        </Typography>
                    </span>
                    {outcome.rarity ? (
                        <span className="map-event-rarity">
                            <Typography variant="caption" color={RARITY_COLOR[outcome.rarity]} size="xs">
                                {RARITY_LABEL[outcome.rarity]}
                            </Typography>
                        </span>
                    ) : null}
                </div>

                {outcome.message ? (
                    <Typography variant="body" color="text" size="md">
                        {outcome.message}
                    </Typography>
                ) : null}

                {isBattle && enemies.length > 0 ? (
                    <div className="map-event-gains">
                        <Typography variant="caption" color="muted" size="sm">ENEMIES AHEAD</Typography>
                        {enemies.map((line) => (
                            <div key={line} className="map-event-row">
                                <Icon source={{ symbol: 'skull', color: 'var(--danger)' }} size="s" />
                                <Typography variant="label" color="danger">{line}</Typography>
                            </div>
                        ))}
                    </div>
                ) : null}

                {hasRewards ? (
                    <div className="map-event-gains">
                        <Typography variant="caption" color="muted" size="sm">
                            {isHazard ? 'EFFECT' : 'OBTAINED'}
                        </Typography>
                        {outcome.gold ? (
                            <div className="map-event-row">
                                <Icon source={{ symbol: 'payments', color: 'var(--gold)' }} size="s" />
                                <Typography
                                    variant="value"
                                    color={outcome.gold > 0 ? 'gold' : 'danger'}
                                >
                                    {outcome.gold > 0 ? `+${outcome.gold} G` : `${outcome.gold} G`}
                                </Typography>
                            </div>
                        ) : null}
                        {(outcome.items ?? []).map((grant) => {
                            const meta = itemMetaOf(grant.itemId);
                            return (
                                <div key={`${grant.itemId}-${grant.quantity}`} className="map-event-row">
                                    <Icon id={meta.icon} size="s" />
                                    <Typography variant="label" color="accent">
                                        {grant.quantity}× {meta.name}
                                    </Typography>
                                </div>
                            );
                        })}
                        {outcome.cargo?.integrity ? (
                            <div className="map-event-row">
                                <Icon
                                    source={{
                                        symbol: 'local_shipping',
                                        color: outcome.cargo.integrity > 0 ? 'var(--heal)' : 'var(--danger)',
                                    }}
                                    size="s"
                                />
                                <Typography
                                    variant="label"
                                    color={outcome.cargo.integrity > 0 ? 'heal' : 'danger'}
                                >
                                    Cargo Integrity {outcome.cargo.integrity > 0 ? '+' : ''}{outcome.cargo.integrity}%
                                </Typography>
                            </div>
                        ) : null}
                        {outcome.cargo?.quantity ? (
                            <div className="map-event-row">
                                <Icon
                                    source={{
                                        symbol: 'inventory_2',
                                        color: outcome.cargo.quantity > 0 ? 'var(--heal)' : 'var(--danger)',
                                    }}
                                    size="s"
                                />
                                <Typography
                                    variant="label"
                                    color={outcome.cargo.quantity > 0 ? 'heal' : 'danger'}
                                >
                                    Cargo Crates {outcome.cargo.quantity > 0 ? '+' : ''}{outcome.cargo.quantity}
                                </Typography>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <div className="map-travel-actions">
                    {isBattle ? (
                        <Button label="Fight!" height="md" accent="danger" onClick={onFight} />
                    ) : (
                        <Button label="Continue" height="md" accent="gold" onClick={onContinue} />
                    )}
                </div>
            </div>
        </div>
    );
}
