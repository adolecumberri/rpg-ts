import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../../ui/buttons/Button';
import { Icon } from './Icon';

export type ActionIcon =
    | string
    | { src: string; alt?: string }
    | { icon: string; size?: number }
    | { svg: string; color?: string }
    | { symbol: string; color?: string };

const ICON_SIZES: Record<'sm' | 'md' | 'lg', number> = {
    sm: 3.5,
    md: 4.5,
    lg: 5.5,
};

function iconNodeOf(icon: ActionIcon | undefined, size: 'sm' | 'md' | 'lg'): ReactNode {
    if (!icon) return <Icon id="default" size={ICON_SIZES[size]} />;
    if (typeof icon === 'string') return <span className="action-btn-icon">{icon}</span>;
    if ('src' in icon) {
        return (
            <img
                className="action-btn-icon action-btn-icon--img"
                src={icon.src}
                alt={icon.alt ?? ''}
            />
        );
    }
    if ('svg' in icon) {
        return (
            <svg
                className="action-btn-svg"
                viewBox="0 0 16 16"
                fill="currentColor"
                style={{ color: icon.color ?? 'currentColor' }}
                aria-hidden="true"
            >
                <path d={icon.svg} />
            </svg>
        );
    }
    if ('symbol' in icon) {
        return (
            <span
                className="action-btn-icon action-btn-symbol material-symbol"
                style={{ color: icon.color ?? 'currentColor' }}
                aria-hidden="true"
            >
                {icon.symbol}
            </span>
        );
    }
    return <Icon id={icon.icon} size={icon.size ?? ICON_SIZES[size]} />;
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
    tone?: 'default' | 'primary' | 'danger';
    // A color for the button's left border accent (the battle commands:
    // attack red, skill blue, defend yellow, flee red).
    accent?: string;
    disabled?: boolean;
    disabledReason?: string;
    selected?: boolean;
    // The badge on a picked cell ('✓' or '✓×2' for stacked hits).
    mark?: string;
    // A corner chip next to the label (the gold ↑ level-up badge:
    // guides the player to the bar entry that resolves it).
    badge?: string;
    // The muted sub-label under the label.
    sub?: string;
    // The hover tooltip shown over the cell (skills: only the stat
    // changes — the label already carries the skill name).
    tip?: string;
    // The grid slot (1-based) and whether the cell spans the whole row
    // (both grid columns) — screens pin their buttons to fixed places.
    slot?: number;
    wide?: boolean;
    // A static node rendered in place of the button (the forecast's
    // combatant cards): same slot placement, no click behavior.
    custom?: ReactNode;
    onClick?: () => void;
};

// The three size modes: button height and page capacity.
// sm: 8u buttons x 5 rows (10 per page) · md: 10u x 4 rows (8) ·
// lg: 12u x 3 rows (6). All three total the same 44u of height.
const MODES = {
    sm: { capacity: 10 },
    md: { capacity: 8 },
    lg: { capacity: 6 },
} as const;

export type ActionBarSize = keyof typeof MODES;

function layoutFor(count: number): 'rows' | 'grid' {
    // 1-3 stack as rows, except 2 which fits a clean 50/50 grid.
    if (count === 2) return 'grid';
    return count <= 3 ? 'rows' : 'grid';
}

// The grid placement shared by buttons and custom cells: slot 1 = row
// 1 col 1, slot 2 = row 1 col 2, and so on down the two columns.
function slotStyle(slot?: number, wide?: boolean): CSSProperties {
    if (!slot) return {};
    return {
        gridRow: Math.ceil(slot / 2),
        gridColumn: wide ? '1 / span 2' : String(((slot - 1) % 2) + 1),
    };
}

/**
 * The shared action-bar engine: the grid layout matrix, the pagination
 * with its page controls inside the grid, the pinned cancel slot, the
 * floating accept and the inline hint. Specialized bars (OptionsBar,
 * TargetBar) build the cells; the screen owns the state.
 *
 *   first page  = cancel (when picking) in slot 5 + More in slot 6
 *   middle pages = Back (page) in slot 5 + More in slot 6
 *   last page   = Back (page) in slot 5, slot 6 empty
 *
 * The page controls render like the other actions (icon slot + title
 * + caption) with a Material Symbol chevron in the icon box.
 */
export function ActionBar({
    cells,
    size = 'lg',
    back,
    accept,
    pinLast = false,
    banner,
}: {
    cells: ActionBarCell[];
    size?: ActionBarSize;
    // The cancel option (slot 5 on the first page): shown while the
    // current pick is undoable. Renders as a standard action button
    // (icon slot + title) with the pixel close icon by default.
    back?: { label?: string; icon?: ActionIcon; wide?: boolean; onClick: () => void };
    // The floating accept: shown when the caller passes it, over the
    // panel's top edge, MD size.
    accept?: { label?: string; onClick: () => void };
    // The last cell is pinned to the final grid slot (6 in lg, where
    // More would sit) so short lists show it instead of paginating.
    pinLast?: boolean;
    // A banner spanning the first two slots of the first page (the
    // world map shows the place name there; any node fits, so screens
    // can drop a compact card into the slot).
    banner?: ReactNode;
}) {
    const [page, setPage] = useState(0);
    const [hint, setHint] = useState<string | null>(null);

    const mode = MODES[size];
    // The pinned cell leaves the paginated list.
    const list = pinLast && cells.length > 0 ? cells.slice(0, -1) : cells;
    const pinned = pinLast && cells.length > 0 ? cells[cells.length - 1] : undefined;
    // The cancel occupies a slot on the first page only, and the
    // banner occupies the first two slots of the first page.
    const special = back ? 1 : 0;
    const firstPage = mode.capacity - 1 - special - (banner ? 2 : 0);
    const middlePage = mode.capacity - 2;

    // A fresh cell list starts over at the first page.
    useEffect(() => {
        setPage(0);
    }, [cells, size]);

    useEffect(() => {
        if (!hint) return;
        const timer = window.setTimeout(() => setHint(null), 2200);
        return () => window.clearTimeout(timer);
    }, [hint]);

    if (cells.length === 0 && !back && !accept && !banner) return null;

    const capacity = mode.capacity - special;
    const pages = list.length <= capacity ?
        1 :
        1 + Math.ceil((list.length - firstPage) / middlePage);

    const start = page === 0 ? 0 : firstPage + (page - 1) * middlePage;
    const count = page === 0 ?
        Math.min(firstPage, list.length) :
        Math.min(middlePage, list.length - start);
    const visible = list.slice(start, start + count);
    // The banner spans two cells, so the bar always uses the grid.
    const layout = banner ?
        'grid' :
        layoutFor(pages === 1 ? visible.length + special + (pinned ? 1 : 0) : mode.capacity);

    const press = (cell: ActionBarCell) => {
        if (cell.disabled) {
            setHint(cell.disabledReason ?? `${cell.label} is unavailable.`);
            return;
        }
        cell.onClick?.();
    };

    const rendered: ReactNode[] = [];
    // The banner occupies the first two slots of the first page. Text
    // banners keep the slot's centered label chrome; node banners (a
    // card, an item) own the full slot so they align with the buttons.
    const bannerIsNode = banner !== undefined && typeof banner !== 'string';
    if (banner && page === 0) {
        rendered.push(
            <div
                key="banner"
                className={`action-bar-banner${bannerIsNode ? ' action-bar-banner--node' : ''}`}
            >
                {banner}
            </div>,
        );
    }
    for (const cell of visible) {
        if (cell.custom !== undefined) {
            rendered.push(
                <div
                    key={cell.id}
                    className="action-bar-cell"
                    style={slotStyle(cell.slot, cell.wide)}
                >
                    {cell.custom}
                </div>,
            );
            continue;
        }
        rendered.push(
            <Button actionBar
                key={cell.id}
                label={cell.label}
                iconNode={iconNodeOf(cell.icon, size)}
                height={size}
                accentColor={cell.accent}
                disabled={cell.disabled}
                selected={cell.selected}
                mark={cell.mark}
                badge={cell.badge}
                sublabel={cell.sub}
                tip={cell.tip}
                gridSlot={cell.slot}
                wide={cell.wide}
                onClick={() => press(cell)}
            />,
        );
    }

    // Slot 6 (the last): More on every page but the last — or the
    // pinned cell when pinLast reserves the slot.
    const nextSlot = pages > 1 && page < pages - 1 && !pinned ? mode.capacity : undefined;
    if (nextSlot !== undefined) {
        rendered.push(
            <Button actionBar
                key="nav-next"
                label="More"
                iconNode={iconNodeOf({ symbol: 'chevron_right', color: 'var(--accent)' }, size)}
                height={size}
                gridSlot={nextSlot}
                sublabel="Next page"
                onClick={() => setPage((p) => p + 1)}
            />,
        );
    }

    if (pinned) {
        rendered.push(
            <Button actionBar
                key={`pinned-${pinned.id}`}
                label={pinned.label}
                iconNode={iconNodeOf(pinned.icon, size)}
                height={size}
                accentColor={pinned.accent}
                disabled={pinned.disabled}
                selected={pinned.selected}
                mark={pinned.mark}
                gridSlot={mode.capacity}
                onClick={() => press(pinned)}
            />,
        );
    }

    // Slot 5: Cancel on the first page (while picking), Back (page) on
    // the later ones.
    if (page === 0 && back) {
        rendered.push(
            <Button actionBar
                key="cancel"
                label={back.label ?? 'Cancel'}
                iconNode={iconNodeOf(back.icon ?? { icon: 'atras' }, size)}
                height={size}
                gridSlot={mode.capacity - 1}
                wide={back.wide}
                onClick={back.onClick}
            />,
        );
    } else if (page > 0) {
        rendered.push(
            <Button actionBar
                key="nav-back"
                label="Back"
                iconNode={iconNodeOf({ symbol: 'chevron_left', color: 'var(--accent)' }, size)}
                height={size}
                gridSlot={mode.capacity - 1}
                sublabel="Previous page"
                onClick={() => setPage((p) => p - 1)}
            />,
        );
    }

    return (
        <div className={`action-bar action-bar--${size}`}>
            {accept ? (
                <div className="action-bar-accept">
                    <Button actionBar
                        label={accept.label ?? 'Accept'}
                        iconNode={iconNodeOf('✓', size)}
                        height="md"
                        accent="gold"
                        onClick={accept.onClick}
                    />
                </div>
            ) : null}
            {hint ? <div className="action-bar-hint pixel-inset">{hint}</div> : null}
            <div className={`action-bar-grid action-bar-grid--${layout}`}>
                {rendered}
            </div>
        </div>
    );
}
