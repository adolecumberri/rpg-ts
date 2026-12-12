import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { Character } from '@rpg';
import { heldJobOf, intervalFromSpeed, tauntSharesOf } from '@core';
import { COMBAT_PARTY_STAT_ORDER } from '../../constants/combat';
import { STAT_CATALOG } from '../../constants/stats';
import type { TurnQueueEntry } from '../../state/combat';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';

function rowTagOf(position?: string): string {
    if (position === 'back') return 'BACK';
    if (position === 'center') return 'CTR';
    return 'FRONT';
}

/** In-battle party roster & stats inspector modal. */
export function CombatPartyModal({
    allies,
    order,
    onClose,
}: {
    allies: readonly Character[];
    order: readonly TurnQueueEntry[];
    onClose: () => void;
}) {
    const [selectedId, setSelectedId] = useState<string | undefined>(allies[0]?.id);
    const selected = allies.find((entry) => entry.id === selectedId) ?? allies[0];
    const aggroShares = tauntSharesOf(allies);
    const selectedSpeed = selected ? Math.round(selected.getStat('speed')) : 0;
    const selectedAggro = selected ? aggroShares.get(selected.id) ?? 0 : 0;

    const statRows = COMBAT_PARTY_STAT_ORDER
        .map((key) => STAT_CATALOG.find((entry) => entry.key === key))
        .filter((entry): entry is (typeof STAT_CATALOG)[number] => Boolean(entry))
        .map((entry) => ({
            key: entry.key,
            icon: entry.icon,
            label: entry.label,
            colorVar: entry.colorVar,
            value: `${entry.prefix ?? ''}${Math.round(selected ? selected.getStat(entry.key) : 0)}${entry.suffix ?? ''}`,
        }));

    return (
        <div className="combat-party-overlay" role="dialog" aria-modal="true" aria-label="Party stats">
            <div className="combat-party-head">
                <Typography variant="title" color="accent">PARTY</Typography>
                <Button
                    label="Close"
                    iconOnly
                    height="sm"
                    iconNode={<Icon source={{ symbol: 'close', color: 'var(--text-cream)' }} size="s" />}
                    onClick={onClose}
                />
            </div>

            <div className="combat-party-list">
                {allies.map((ally) => {
                    const isSelected = selected?.id === ally.id;
                    const queueIndex = order.findIndex((entry) => entry.id === ally.id);
                    const job = heldJobOf(ally)?.title ?? 'Adventurer';
                    const hpText = `HP ${Math.round(ally.stats.hp)}/${Math.round(ally.stats.totalHp)}`;
                    const mpText = `MP ${Math.round(ally.stats.mana ?? 0)}/${Math.round(ally.stats.totalMana ?? 0)}`;
                    const aggro = aggroShares.get(ally.id) ?? 0;
                    const rowTag = rowTagOf(ally.position);
                    const queueTag = queueIndex !== -1 ? `#${queueIndex + 1}` : '—';
                    return (
                        <Button
                            key={ally.id}
                            height="md"
                            label={`${ally.name} · Lv.${ally.experience.level} ${job}`}
                            sublabel={`${rowTag} · ${aggro}% aggro · ${hpText} · ${mpText}`}
                            value={queueTag}
                            selected={isSelected}
                            onClick={() => setSelectedId(ally.id)}
                        />
                    );
                })}
            </div>

            {selected ? (
                <div className="combat-party-stats">
                    <Typography variant="subtitle" color="accent" truncate>
                        {selected.name} · {rowTagOf(selected.position)} · {selectedAggro}% aggro ·
                        {' '}SPD {selectedSpeed} ({intervalFromSpeed(selectedSpeed)})
                    </Typography>
                    <div className="combat-party-stats-grid">
                        {statRows.map((row) => (
                            <div key={row.key} className="combat-party-stat">
                                <Icon id={row.icon} size="s" />
                                <Typography variant="caption" color="muted" truncate>
                                    {row.label}
                                </Typography>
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
            ) : null}
        </div>
    );
}
