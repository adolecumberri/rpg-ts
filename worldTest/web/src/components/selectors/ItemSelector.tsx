import type { ReactNode } from 'react';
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
    headerRight?: ReactNode;
    feedback?: string | null;
    emptyText?: string;
};

/**
 * Shared item-selection view used across Inventory, Character Equipment,
 * and future item pickers. Enforces one canonical order everywhere:
 * summary bar -> icon section tabs -> notice -> item list -> item details.
 */
export function ItemSelector<Section extends string>({
    sections,
    sectionMeta,
    activeSection,
    onSectionChange,
    items,
    selectedId,
    onSelect,
    headerRight,
    feedback,
    emptyText = 'No items in this section.',
}: ItemSelectorProps<Section>) {
    const selected = items.find((item) => item.id === selectedId) ?? null;

    return (
        <div className="item-selector">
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

            {feedback ? (
                <div className="item-selector-notice" role="status">
                    <Typography variant="label" color="accent">{feedback}</Typography>
                </div>
            ) : null}

            <div className="item-selector-panel">
                {items.length === 0 ? (
                    <Typography variant="caption" color="muted">{emptyText}</Typography>
                ) : (
                    items.map((item) => {
                        const rowClasses = [
                            'item-selector-row',
                            selected?.id === item.id && 'item-selector-row--selected',
                            item.disabled && 'item-selector-row--disabled',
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
                                <Typography variant="caption" color="muted" className="item-selector-count">
                                    {item.countLabel}
                                </Typography>
                            </button>
                        );
                    })
                )}
            </div>

            {selected ? (
                <div className="item-selector-panel">
                    <div className="item-selector-detail-head">
                        <Typography variant="subtitle" color="accent" truncate>
                            {selected.name}
                        </Typography>
                        {selected.metaLabel ? (
                            <Typography variant="caption" color="muted">
                                {selected.metaLabel}
                            </Typography>
                        ) : null}
                    </div>
                    {selected.disabledReason ? (
                        <Typography variant="caption" color="danger">
                            {selected.disabledReason}
                        </Typography>
                    ) : null}
                    {selected.description ? (
                        <RichText text={selected.description} />
                    ) : null}
                    <div className="item-selector-stats">
                        {selected.stats.filter((stat) => stat.value !== '').map((stat) => (
                            <div key={stat.key} className="item-selector-stat-row">
                                <span className="item-selector-stat-label">
                                    <Icon id={stat.icon} size="s" />
                                    <Typography variant="caption" color="muted">{stat.label}</Typography>
                                </span>
                                <Typography variant="value" color="heal">{stat.value}</Typography>
                            </div>
                        ))}
                    </div>
                    {selected.skills && selected.skills.length > 0 ? (
                        <div className="item-selector-skills">
                            <Typography variant="caption" color="muted">ITEM SKILLS</Typography>
                            {selected.skills.map((skill) => (
                                <div key={skill.name} className="item-selector-skill-card">
                                    <Typography variant="label" color="accent">{skill.name}</Typography>
                                    <Typography variant="caption" color="text">{skill.description}</Typography>
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
