import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import type { IconId } from '../../ui/icons/Icon';
import { RichText } from '../../ui/typography/RichText';
import { Typography } from '../../ui/typography/Typography';
import type { StatRowView } from '../../state/team/equipmentStats';
import './ItemSelector.css';

export type SelectorSectionMeta = {
    label: string;
    icon: IconId;
};

export type SelectorItem = {
    id: string;
    key: string;
    name: string;
    description?: string;
    icon: IconId;
    countLabel: string;
    /** Gold price shown in each row and detail header when `shop` is true. */
    priceLabel?: string;
    /** Highlights the price in danger red and dims the row when `shop` is true. */
    unaffordable?: boolean;
    metaLabel?: string;
    disabled?: boolean;
    disabledReason?: string;
    stats: readonly StatRowView[];
    skills?: readonly { name: string; description: string }[];
};

export type ItemSelectorProps<Section extends string> = {
    sections: readonly Section[];
    sectionMeta: Record<Section, SelectorSectionMeta>;
    activeSection: Section;
    onSectionChange: (section: Section) => void;
    items: readonly SelectorItem[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    /** Enables shop presentation: displays item gold prices in rows and details. */
    shop?: boolean;
    headerRight?: ReactNode;
    emptyText?: string;
    emptyDetailText?: string;
};

/**
 * Shared item-selection view used across Equipment, Inventory, and Shop.
 * Fixed full-frame layout: section bar -> icon tabs -> scrollable item list ->
 * reserved fixed-height description & stats pane at the bottom.
 */
export function ItemSelector<Section extends string>({
    sections,
    sectionMeta,
    activeSection,
    onSectionChange,
    items,
    selectedId,
    onSelect,
    shop = false,
    headerRight,
    emptyText = 'No items in this section.',
    emptyDetailText = 'Select an item to view its details.',
}: ItemSelectorProps<Section>) {
    const selected = items.find((item) => item.id === selectedId) ?? null;

    return (
        <div className="item-selector">
            <div className="item-selector-top">
                <div className="item-selector-header">
                    <Typography variant="caption" color="muted" truncate>
                        {sectionMeta[activeSection].label} ({items.length})
                    </Typography>
                    {headerRight ?? null}
                </div>

                <div className="item-selector-tabs">
                    {sections.map((section) => {
                        const meta = sectionMeta[section];
                        return (
                            <Button
                                key={section}
                                height="sm"
                                label={meta.label}
                                iconNode={<Icon id={meta.icon} size="s" />}
                                iconOnly
                                selected={activeSection === section}
                                onClick={() => onSectionChange(section)}
                            />
                        );
                    })}
                </div>
            </div>

            <div className="item-selector-panel item-selector-list-panel">
                {items.length === 0 ? (
                    <Typography variant="caption" color="muted">{emptyText}</Typography>
                ) : (
                    items.map((item) => {
                        const rowClasses = [
                            'item-selector-row',
                            shop && 'item-selector-row--shop',
                            selected?.id === item.id && 'item-selector-row--selected',
                            (item.disabled || (shop && item.unaffordable)) && 'item-selector-row--disabled',
                        ].filter(Boolean).join(' ');
                        return (
                            <button
                                key={item.key}
                                type="button"
                                className={rowClasses}
                                onClick={() => onSelect(item.id)}
                            >
                                <Icon id={item.icon} size="s" />
                                <Typography variant="label" color="text" truncate>
                                    {item.name}
                                </Typography>
                                {shop ? (
                                    <Typography
                                        variant="value"
                                        color={item.unaffordable ? 'danger' : 'gold'}
                                        className="item-selector-price"
                                    >
                                        {item.priceLabel ?? ''}
                                    </Typography>
                                ) : null}
                                <Typography variant="caption" color="muted" className="item-selector-count">
                                    {item.countLabel}
                                </Typography>
                            </button>
                        );
                    })
                )}
            </div>

            <div className="item-selector-panel item-selector-detail-panel">
                {selected ? (
                    <>
                        <div className="item-selector-detail-head">
                            <Typography variant="subtitle" color="accent" truncate>
                                {selected.name}
                            </Typography>
                            <div className="item-selector-detail-meta">
                                {shop && selected.priceLabel ? (
                                    <Typography
                                        variant="value"
                                        color={selected.unaffordable ? 'danger' : 'gold'}
                                    >
                                        {selected.priceLabel}
                                    </Typography>
                                ) : null}
                                {selected.metaLabel ? (
                                    <Typography variant="caption" color="muted">
                                        {selected.metaLabel}
                                    </Typography>
                                ) : null}
                            </div>
                        </div>
                        {selected.disabledReason ? (
                            <Typography variant="caption" color="danger">
                                {selected.disabledReason}
                            </Typography>
                        ) : null}
                        {selected.description ? (
                            <RichText text={selected.description} size="md" />
                        ) : null}
                        {selected.stats.some((stat) => stat.value !== '') ? (
                            <div className="item-selector-stats">
                                {selected.stats.filter((stat) => stat.value !== '').map((stat) => (
                                    <div key={stat.key} className="item-selector-stat-row">
                                        <span className="item-selector-stat-label">
                                            <Icon id={stat.icon} size="s" />
                                            <Typography variant="caption" color="muted" truncate>
                                                {stat.label}
                                            </Typography>
                                        </span>
                                        <Typography
                                            variant="value"
                                            style={{ '--typo-color': stat.colorVar } as CSSProperties}
                                        >
                                            {stat.value}
                                        </Typography>
                                    </div>
                                ))}
                            </div>
                        ) : null}
                        {selected.skills && selected.skills.length > 0 ? (
                            <div className="item-selector-skills">
                                <Typography variant="caption" color="muted">ITEM SKILLS</Typography>
                                {selected.skills.map((skill) => (
                                    <div key={skill.name} className="item-selector-skill-card">
                                        <Typography variant="label" color="accent">{skill.name}</Typography>
                                        <RichText text={skill.description} variant="caption" color="text" />
                                    </div>
                                ))}
                            </div>
                        ) : null}
                    </>
                ) : (
                    <div className="item-selector-detail-empty">
                        <Typography variant="caption" color="muted">{emptyDetailText}</Typography>
                    </div>
                )}
            </div>
        </div>
    );
}
