import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../../ui/buttons/Button';
import type { ButtonAccent, ButtonHeight } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import type { IconId, IconSize, IconSource } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { isIconId } from '../../assets/icons';
import { planBar, rowOf } from './actionBarLayout';
import type { BarItem } from './actionBarLayout';
import {
    ACTION_BAR_HINT_MS,
    ACTION_BAR_MODES,
    CELL_WIDTH_TOKEN,
    WIDTH_PAGE_PLANS,
} from './actionBar.constants';
import type { ActionBarCellWidth, ActionBarSize } from './actionBar.constants';
import './ActionBar.css';

export type { ActionBarCellWidth, ActionBarSize };

/**
 * Icon input accepted by ActionBar cells. Extends the canonical IconSource
 * with a raw text/emoji fallback and optional explicit sheet-icon sizing.
 */
export type ActionIcon =
    | IconSource
    | string
    | { icon: IconId; size?: number };

function iconSizeFor(size: ButtonHeight): IconSize {
    return size === 'sm' ? 's' : size === 'md' ? 'm' : 'l';
}

function iconNodeOf(icon: ActionIcon | undefined, size: ButtonHeight): ReactNode {
    const iconSize = iconSizeFor(size);
    if (!icon) return <Icon id="default" size={iconSize} />;
    if (typeof icon === 'string') {
        return isIconId(icon) ?
            <Icon id={icon} size={iconSize} /> :
            <Icon source={{ text: icon }} size={iconSize} />;
    }
    if ('icon' in icon) {
        return <Icon id={icon.icon} size={icon.size ?? iconSize} />;
    }
    return <Icon source={icon} size={iconSize} />;
}

/**
 * One cell the bar renders. The bar is a pure chrome engine: it knows
 * nothing about skills, targets or selection semantics — it lays out
 * whatever cells it receives, paginates them and pins the controls.
 */
export type ActionBarCell = {
    id: string;
    label: string;
    icon?: ActionIcon;
    // The button's colour accent: a semantic one, or a raw colour
    // (accentColor) as the escape hatch.
    accent?: ButtonAccent;
    accentColor?: string;
    disabled?: boolean;
    // Shown in the hint when a disabled cell is pressed.
    disabledReason?: string;
    selected?: boolean;
    // The badge on a picked cell ('✓' or '✓×2' for stacked hits).
    mark?: string;
    // A chip next to the mark (the gold ↑ level-up badge). Both render in
    // the button's value slot, badge first.
    badge?: string;
    // The muted sub-label under the label.
    sub?: string;
    // The native tooltip over the cell.
    tip?: string;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    // Fixed width from the design tokens (icon/full/half/quarter/fifth).
    width?: ActionBarCellWidth;
    // PINNED placement: the 1-based slot this cell always occupies (every
    // page), and whether it spans the whole row of that slot. Cells without
    // a slot flow into the free slots, in order.
    slot?: number;
    wide?: boolean;
    // A static node rendered in place of the button (the forecast's
    // combatant cards): same slot placement, no click behavior.
    custom?: ReactNode;
    onClick?: () => void;
};

function chunk<T>(items: T[], size: number): T[][] {
    const pages: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
        pages.push(items.slice(i, i + size));
    }
    return pages;
}

// slot 1 = row 1 col 1, slot 2 = row 1 col 2, and so on down two columns.
function placement(slot: number, wide: boolean): CSSProperties {
    return {
        gridRow: rowOf(slot),
        gridColumn: wide ? '1 / span 2' : ((slot - 1) % 2) + 1,
    };
}

/**
 * The shared action-bar engine. Layout and pagination are decided by the
 * pure planner in actionBarLayout.ts (for 2-col grid cells) or by
 * WIDTH_PAGE_PLANS (for explicit-width cells).
 */
export function ActionBar({
    cells,
    size = 'lg',
    back,
    accept,
    banner,
    pager,
}: {
    cells: ActionBarCell[];
    size?: ActionBarSize;
    // The cancel button, first page only. `slot` is where it sits.
    back?: { label?: string; icon?: ActionIcon; slot?: number; wide?: boolean; onClick: () => void };
    // The floating accept: shown when the caller passes it, over the
    // panel's top edge, MD size.
    accept?: { label?: string; onClick: () => void };
    // A banner spanning the first two slots of the first page (any node).
    banner?: ReactNode;
    // Where the pagination controls go (default: the last two slots).
    pager?: { prevSlot?: number; nextSlot?: number };
}) {
    const mode = ACTION_BAR_MODES[size];
    const capacity = mode.capacity;

    // Width cells follow their own page plan; the grid paginates the rest.
    const widthCells = cells.filter((cell) => cell.width !== undefined);
    const useWidthMode = widthCells.length > 0;
    const gridCells = useWidthMode ? [] : cells;

    const primaryWidth = widthCells[0]?.width;
    const widthPlan = primaryWidth ? WIDTH_PAGE_PLANS[`${size}:${primaryWidth}`] : undefined;
    const widthPages = widthPlan ? chunk(widthCells, widthPlan.itemsPerPage) : [widthCells];
    const showWidthPager = Boolean(widthPlan && widthCells.length > widthPlan.overflowThreshold);

    // Reset pagination cleanly whenever the rendered cell set or bar size changes.
    const signature = `${size}:${cells.map((cell) => `${cell.id}:${cell.width ?? ''}`).join('|')}`;
    const [pageState, setPageState] = useState<{ signature: string; grid: number; width: number }>({
        signature,
        grid: 0,
        width: 0,
    });
    const [hint, setHint] = useState<string | null>(null);

    const activeGridPage = pageState.signature === signature ? pageState.grid : 0;
    const activeWidthPage = pageState.signature === signature ? pageState.width : 0;

    useEffect(() => {
        if (!hint) return;
        const timer = window.setTimeout(() => setHint(null), ACTION_BAR_HINT_MS);
        return () => window.clearTimeout(timer);
    }, [hint]);

    const hasBanner = Boolean(banner);
    if (cells.length === 0 && !back && !accept && !hasBanner) return null;

    const pages = planBar<ActionBarCell>({
        cells: gridCells,
        capacity,
        banner: hasBanner,
        back: back ? { slot: back.slot, wide: back.wide } : undefined,
        prevSlot: pager?.prevSlot,
        nextSlot: pager?.nextSlot,
    });
    const current = Math.min(activeGridPage, pages.length - 1);
    const pageValue = pages.length > 1 ? `${current + 1}/${pages.length}` : undefined;

    const setGridPage = (next: number) => {
        setPageState({ signature, grid: next, width: activeWidthPage });
    };

    const setWidthPage = (next: number) => {
        setPageState({ signature, grid: activeGridPage, width: next });
    };

    const renderItem = (item: BarItem<ActionBarCell>): ReactNode => {
        const style = placement(item.slot, item.wide);

        switch (item.kind) {
        case 'banner': {
            const isNode = typeof banner !== 'string';
            return (
                <div
                    key="banner"
                    className={`action-bar-banner${isNode ? ' action-bar-banner--node' : ''}`}
                    style={style}
                >
                    {isNode ? banner : (
                        <Typography variant="label" color="accent" truncate>
                            {banner}
                        </Typography>
                    )}
                </div>
            );
        }

        case 'back':
            return (
                <div key="back" className="action-bar-slot" style={style}>
                    <Button
                        label={back?.label ?? 'Cancel'}
                        iconNode={iconNodeOf(back?.icon ?? { icon: 'atras' }, size)}
                        height={size}
                        fit
                        onClick={back?.onClick}
                    />
                </div>
            );

        case 'prev':
            return (
                <div key="prev" className="action-bar-slot" style={style}>
                    <Button
                        label="Back"
                        sublabel="Previous page"
                        value={pageValue}
                        iconNode={iconNodeOf({ symbol: 'chevron_left', color: 'var(--accent)' }, size)}
                        height={size}
                        fit
                        onClick={() => setGridPage(Math.max(0, current - 1))}
                    />
                </div>
            );

        case 'next':
            return (
                <div key="next" className="action-bar-slot" style={style}>
                    <Button
                        label="More"
                        sublabel="Next page"
                        value={pageValue}
                        iconNode={iconNodeOf({ symbol: 'chevron_right', color: 'var(--accent)' }, size)}
                        height={size}
                        fit
                        onClick={() => setGridPage(Math.min(pages.length - 1, current + 1))}
                    />
                </div>
            );

        case 'cell': {
            const { cell } = item;
            if (cell.custom !== undefined) {
                return (
                    <div key={cell.id} className="action-bar-slot" style={style}>
                        {cell.custom}
                    </div>
                );
            }
            const value = [cell.badge, cell.mark].filter(Boolean).join(' ') || undefined;
            return (
                <div
                    key={cell.id}
                    className={`action-bar-slot${cell.disabled ? ' action-bar-slot--disabled' : ''}`}
                    style={style}
                    onClick={cell.disabled && cell.disabledReason ?
                        () => setHint(cell.disabledReason ?? null) :
                        undefined}
                >
                    <Button
                        label={cell.label}
                        sublabel={cell.sub}
                        value={value}
                        iconNode={iconNodeOf(cell.icon, size)}
                        height={size}
                        fit
                        accent={cell.accent}
                        accentColor={cell.accentColor}
                        disabled={cell.disabled}
                        selected={cell.selected}
                        iconOnly={cell.iconOnly}
                        title={cell.tip}
                        onClick={cell.disabled ? undefined : cell.onClick}
                    />
                </div>
            );
        }
        }
    };

    const renderWidthCell = (cell: ActionBarCell): ReactNode => {
        const value = [cell.badge, cell.mark].filter(Boolean).join(' ') || undefined;
        return (
            <div
                key={cell.id}
                className={`action-bar-slot${cell.disabled ? ' action-bar-slot--disabled' : ''}`}
                onClick={cell.disabled && cell.disabledReason ?
                    () => setHint(cell.disabledReason ?? null) :
                    undefined}
            >
                <Button
                    label={cell.label}
                    sublabel={cell.sub}
                    value={value}
                    iconNode={iconNodeOf(cell.icon, size)}
                    height={size}
                    fit
                    accent={cell.accent}
                    accentColor={cell.accentColor}
                    disabled={cell.disabled}
                    selected={cell.selected}
                    iconOnly={cell.iconOnly}
                    title={cell.tip}
                    onClick={cell.disabled ? undefined : cell.onClick}
                />
            </div>
        );
    };

    const widthCurrent = Math.min(activeWidthPage, widthPages.length - 1);
    const widthPlanStyle = widthPlan && primaryWidth ? (() => {
        const itemRows = showWidthPager ?
            widthPlan.itemsPerPage / widthPlan.perRow :
            widthPlan.overflowThreshold / widthPlan.perRow;
        const column = primaryWidth === 'icon' ?
            '1fr' :
            CELL_WIDTH_TOKEN[primaryWidth];
        return {
            gridTemplateColumns: `repeat(${widthPlan.perRow}, ${column})`,
            justifyItems: primaryWidth === 'icon' ? 'center' : 'stretch',
            gridTemplateRows: `repeat(${itemRows}, var(--bar-row))`,
            gridRow: `1 / span ${itemRows}`,
        } as CSSProperties;
    })() : undefined;

    return (
        <div className={`action-bar action-bar--${size}`}>
            {accept ? (
                <div className="action-bar-accept">
                    <Button
                        label={accept.label ?? 'Accept'}
                        iconNode={iconNodeOf({ text: '✓' }, 'md')}
                        height="md"
                        accent="gold"
                        onClick={accept.onClick}
                    />
                </div>
            ) : null}
            {hint ? (
                <div className="action-bar-hint" role="status">
                    <Typography variant="label" color="accent">{hint}</Typography>
                </div>
            ) : null}
            {useWidthMode ? (
                <>
                    <div className="action-bar-page" style={widthPlanStyle}>
                        {(showWidthPager ? widthPages[widthCurrent] : widthCells).map(renderWidthCell)}
                    </div>
                    {showWidthPager && widthPlan ? (
                        <div className="action-bar-pager">
                            <Button
                                label="Back"
                                iconNode={iconNodeOf(
                                    { symbol: 'chevron_left', color: 'var(--accent)' },
                                    widthPlan.back.height,
                                )}
                                height={widthPlan.back.height}
                                fit
                                disabled={widthCurrent === 0}
                                onClick={() => setWidthPage(Math.max(0, widthCurrent - 1))}
                            />
                            <Button
                                label="More"
                                iconNode={iconNodeOf(
                                    { symbol: 'chevron_right', color: 'var(--accent)' },
                                    widthPlan.next.height,
                                )}
                                height={widthPlan.next.height}
                                fit
                                disabled={widthCurrent === widthPages.length - 1}
                                onClick={() => setWidthPage(Math.min(widthPages.length - 1, widthCurrent + 1))}
                            />
                        </div>
                    ) : null}
                </>
            ) : (
                <div className="action-bar-grid">
                    {pages[current].map(renderItem)}
                </div>
            )}
        </div>
    );
}
