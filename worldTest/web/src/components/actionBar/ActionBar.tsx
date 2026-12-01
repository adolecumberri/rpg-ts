import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../../ui/buttons/Button';
import type { ButtonAccent } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { planBar } from './actionBarLayout';
import type { BarItem } from './actionBarLayout';
import './ActionBar.css';

export type ActionIcon =
    | string
    | { src: string; alt?: string }
    | { icon: string; size?: number }
    | { svg: string; color?: string }
    | { symbol: string; color?: string };

function iconNodeOf(icon: ActionIcon | undefined, size: 'sm' | 'md' | 'lg'): ReactNode {
    const iconSize = size === 'sm' ? 's' : size === 'md' ? 'm' : 'l';
    if (!icon) return <Icon id="default" size={iconSize} />;
    if (typeof icon === 'string') return <Icon source={{ text: icon }} size={iconSize} />;
    if ('src' in icon) return <Icon source={{ src: icon.src, alt: icon.alt }} size={iconSize} />;
    if ('svg' in icon) return <Icon source={{ svg: icon.svg, color: icon.color }} size={iconSize} />;
    if ('symbol' in icon) return <Icon source={{ symbol: icon.symbol, color: icon.color }} size={iconSize} />;
    return <Icon id={icon.icon} size={icon.size ?? iconSize} />;
}

/**
 * One cell the bar renders. The bar is a pure chrome engine: it knows
 * nothing about skills, targets or selection semantics — it lays out
 * whatever cells it receives, paginates them and pins the controls.
 */
export type ActionBarCellWidth = 'icon' | 'full' | 'half' | 'quarter' | 'fifth';

// The design tokens each cell width renders with. Icon cells size
// themselves with the bar's row height (square buttons).
const CELL_WIDTH_TOKEN: Record<ActionBarCellWidth, string> = {
    icon: 'var(--bar-row)',
    full: 'var(--s80)',
    half: 'var(--s40)',
    quarter: 'var(--s20)',
    fifth: 'var(--s16)',
};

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
    // Absolute width from the CSS variables (--cell-full/half/quarter/fifth).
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

// The three size modes: bar rows (LG 4, MD 5, SM 6) and the 2-column
// grid slots (rows x 2). Row heights live in the CSS.
const MODES = {
    sm: { rows: 6, capacity: 12 },
    md: { rows: 5, capacity: 10 },
    lg: { rows: 4, capacity: 8 },
} as const;

export type ActionBarSize = keyof typeof MODES;

// Case-by-case pagination plans for width cells. Key: `${size}:${width}`.
// overflowThreshold: paginate when there are MORE elements than this.
// itemsPerPage: elements per page once paginated (the page grid already
// reserves nothing; the pager row is appended below the item rows).
type WidthPagePlan = {
    overflowThreshold: number;
    itemsPerPage: number;
    perRow: number;
    back: { slot: number; width: ActionBarCellWidth; height: ActionBarSize };
    next: { slot: number; width: ActionBarCellWidth; height: ActionBarSize };
};

const WIDTH_PAGE_PLANS: Record<string, WidthPagePlan> = {
    'lg:icon': { overflowThreshold: 24, itemsPerPage: 18, perRow: 6, back: { slot: 7, width: 'half', height: 'lg' }, next: { slot: 8, width: 'half', height: 'lg' } },
    'lg:full': { overflowThreshold: 4, itemsPerPage: 3, perRow: 1, back: { slot: 7, width: 'half', height: 'lg' }, next: { slot: 8, width: 'half', height: 'lg' } },
    'lg:half': { overflowThreshold: 8, itemsPerPage: 6, perRow: 2, back: { slot: 7, width: 'half', height: 'lg' }, next: { slot: 8, width: 'half', height: 'lg' } },
    'lg:quarter': { overflowThreshold: 16, itemsPerPage: 12, perRow: 4, back: { slot: 7, width: 'half', height: 'lg' }, next: { slot: 8, width: 'half', height: 'lg' } },
    'lg:fifth': { overflowThreshold: 20, itemsPerPage: 15, perRow: 5, back: { slot: 7, width: 'half', height: 'lg' }, next: { slot: 8, width: 'half', height: 'lg' } },
    'md:icon': { overflowThreshold: 40, itemsPerPage: 32, perRow: 8, back: { slot: 9, width: 'half', height: 'sm' }, next: { slot: 10, width: 'half', height: 'sm' } },
    'md:full': { overflowThreshold: 5, itemsPerPage: 4, perRow: 1, back: { slot: 9, width: 'half', height: 'sm' }, next: { slot: 10, width: 'half', height: 'sm' } },
    'md:half': { overflowThreshold: 10, itemsPerPage: 8, perRow: 2, back: { slot: 9, width: 'half', height: 'sm' }, next: { slot: 10, width: 'half', height: 'sm' } },
    'md:quarter': { overflowThreshold: 20, itemsPerPage: 16, perRow: 4, back: { slot: 9, width: 'half', height: 'sm' }, next: { slot: 10, width: 'half', height: 'sm' } },
    'md:fifth': { overflowThreshold: 25, itemsPerPage: 20, perRow: 5, back: { slot: 9, width: 'half', height: 'sm' }, next: { slot: 10, width: 'half', height: 'sm' } },
    'sm:icon': { overflowThreshold: 60, itemsPerPage: 50, perRow: 10, back: { slot: 11, width: 'half', height: 'sm' }, next: { slot: 12, width: 'half', height: 'sm' } },
    'sm:full': { overflowThreshold: 6, itemsPerPage: 5, perRow: 1, back: { slot: 11, width: 'half', height: 'sm' }, next: { slot: 12, width: 'half', height: 'sm' } },
    'sm:half': { overflowThreshold: 12, itemsPerPage: 10, perRow: 2, back: { slot: 11, width: 'half', height: 'sm' }, next: { slot: 12, width: 'half', height: 'sm' } },
    'sm:quarter': { overflowThreshold: 24, itemsPerPage: 20, perRow: 4, back: { slot: 11, width: 'half', height: 'sm' }, next: { slot: 12, width: 'half', height: 'sm' } },
    'sm:fifth': { overflowThreshold: 30, itemsPerPage: 25, perRow: 5, back: { slot: 11, width: 'half', height: 'sm' }, next: { slot: 12, width: 'half', height: 'sm' } },
};

function chunk<T>(items: T[], size: number): T[][] {
    const pages: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
        pages.push(items.slice(i, i + size));
    }
    return pages;
}

const rowOf = (slot: number) => Math.ceil(slot / 2);

// slot 1 = row 1 col 1, slot 2 = row 1 col 2, and so on down two columns.
function placement(slot: number, wide: boolean): CSSProperties {
    return {
        gridRow: rowOf(slot),
        gridColumn: wide ? '1 / span 2' : ((slot - 1) % 2) + 1,
    };
}

/**
 * The shared action-bar engine. Layout and pagination are decided by the
 * pure planner in actionBarLayout.ts; this component only renders its plan.
 *
 *   - `cell.slot` pins a cell to a slot on every page; the rest flow.
 *   - `back.slot` places the cancel button (default: the second to last
 *     slot, e.g. 5 in lg). First page only.
 *   - If the cells don't fit one page, the bar paginates: Back (previous
 *     page) goes in the second to last slot and More in the last one
 *     (override with `pager`).
 */
export function ActionBar({
    cells,
    size = 'lg',
    back,
    accept,
    pinLast = false,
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
    // Deprecated: give the last cell `slot` instead. Pins the last cell to
    // the final slot while everything fits on one page; once the bar
    // paginates that slot is More, and the cell flows like the others.
    pinLast?: boolean;
    // A banner spanning the first two slots of the first page (any node).
    banner?: ReactNode;
    // Where the pagination controls go (default: the last two slots).
    pager?: { prevSlot?: number; nextSlot?: number };
}) {
    const capacity = MODES[size].capacity;

    // Width cells follow their own page plan; the grid paginates the rest.
    const widthCells = cells.filter((cell) => cell.width !== undefined);
    const gridCells = cells.filter((cell) => cell.width === undefined);
    const widthPlan = widthCells.length > 0 ?
        WIDTH_PAGE_PLANS[`${size}:${widthCells[0].width}`] :
        undefined;
    const widthPages = widthPlan ?
        chunk(widthCells, widthPlan.itemsPerPage) :
        [widthCells];
    const showWidthPager = Boolean(widthPlan && widthCells.length > widthPlan.overflowThreshold);

    // A different list (or size) starts over at the first page.
    const signature = `${size}:${cells.map((cell) => `${cell.id}:${cell.width ?? ''}`).join('|')}`;
    const [page, setPage] = useState(0);
    const [widthPage, setWidthPage] = useState(0);
    const [seen, setSeen] = useState(signature);
    const [hint, setHint] = useState<string | null>(null);
    if (seen !== signature) {
        setSeen(signature);
        setPage(0);
        setWidthPage(0);
    }

    useEffect(() => {
        if (!hint) return;
        const timer = window.setTimeout(() => setHint(null), 2200);
        return () => window.clearTimeout(timer);
    }, [hint]);

    const hasBanner = Boolean(banner);
    if (cells.length === 0 && !back && !accept && !hasBanner) return null;

    const input = pinLast
        ? gridCells.map((cell, i) =>
            i === gridCells.length - 1 && cell.slot === undefined ? { ...cell, slot: capacity } : cell)
        : gridCells;
    const pages = planBar<ActionBarCell>({
        cells: input,
        capacity,
        banner: hasBanner,
        back: back ? { slot: back.slot, wide: back.wide } : undefined,
        prevSlot: pager?.prevSlot,
        nextSlot: pager?.nextSlot,
    });
    const current = seen !== signature ? 0 : Math.min(page, pages.length - 1);
    const pageValue = pages.length > 1 ? `${current + 1}/${pages.length}` : undefined;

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
                        {banner}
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
                            onClick={() => setPage(Math.max(0, current - 1))}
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
                            onClick={() => setPage(Math.min(pages.length - 1, current + 1))}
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
                // A natively disabled button swallows clicks, so a disabled
                // cell lets the click fall through to its slot (the CSS turns
                // off pointer events on the button) and the slot shows the
                // reason.
                return (
                    <div
                        key={cell.id}
                        className={`action-bar-slot${cell.disabled ? ' action-bar-slot--disabled' : ''}`}
                        style={style}
                        onClick={cell.disabled && cell.disabledReason
                            ? () => setHint(cell.disabledReason ?? null)
                            : undefined}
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
                            style={cell.width ? { width: CELL_WIDTH_TOKEN[cell.width] } : undefined}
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
                onClick={cell.disabled && cell.disabledReason
                    ? () => setHint(cell.disabledReason ?? null)
                    : undefined}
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

    const widthCurrent = seen !== signature ? 0 : Math.min(widthPage, widthPages.length - 1);
    const barRows = MODES[size].rows;
    const widthPlanStyle = widthPlan ? (() => {
        const itemRows = showWidthPager
            ? widthPlan.itemsPerPage / widthPlan.perRow
            : widthPlan.overflowThreshold / widthPlan.perRow;
        const column = widthCells[0].width === 'icon'
            ? '1fr'
            : CELL_WIDTH_TOKEN[widthCells[0].width!];
        return {
            gridTemplateColumns: `repeat(${widthPlan.perRow}, ${column})`,
            justifyItems: widthCells[0].width === 'icon' ? 'center' : 'stretch',
            gridTemplateRows: `repeat(${itemRows}, var(--bar-row))`,
            gridRow: `1 / span ${itemRows}`,
        } as CSSProperties;
    })() : undefined;

    const barStyle = { '--bar-rows': barRows } as CSSProperties;

    return (
        <div className={`action-bar action-bar--${size}`} style={barStyle}>
            {accept ? (
                <div className="action-bar-accept">
                    <Button
                        label={accept.label ?? 'Accept'}
                        iconNode={iconNodeOf('✓', 'md')}
                        height="md"
                        accent="gold"
                        onClick={accept.onClick}
                    />
                </div>
            ) : null}
            {hint ? <div className="action-bar-hint" role="status">{hint}</div> : null}
            {widthCells.length > 0 ? (
                <>
                    <div className="action-bar-page" style={widthPlanStyle}>
                        {(showWidthPager ? widthPages[widthCurrent] : widthCells).map(renderWidthCell)}
                    </div>
                    {showWidthPager ? (
                        <div className="action-bar-pager">
                            <Button
                                label="Back"
                                iconNode={iconNodeOf({ symbol: 'chevron_left', color: 'var(--accent)' }, size)}
                                height={size}
                    fit
                                disabled={widthCurrent === 0}
                                onClick={() => setWidthPage(Math.max(0, widthCurrent - 1))}
                            />
                            <Button
                                label="More"
                                iconNode={iconNodeOf({ symbol: 'chevron_right', color: 'var(--accent)' }, size)}
                                height={size}
                    fit
                                disabled={widthCurrent === widthPages.length - 1}
                                onClick={() => setWidthPage(Math.min(widthPages.length - 1, widthCurrent + 1))}
                            />
                        </div>
                    ) : null}
                </>
            ) : null}
            {gridCells.length > 0 ? (
                <div className="action-bar-grid">
                    {pages[current].map(renderItem)}
                </div>
            ) : null}
        </div>
    );
}
