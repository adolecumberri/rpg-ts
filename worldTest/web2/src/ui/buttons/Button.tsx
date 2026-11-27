import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Icon } from '../../components/chrome/Icon';
import type { IconId } from '../../components/chrome/Icon';

export type ButtonHeight = 'sm' | 'md' | 'lg';

// The semantic accent palette. Any other colour must use accentColor
// as a deliberate legacy escape hatch.
export type ButtonAccent =
    | 'physical'
    | 'magical'
    | 'impact'
    | 'gold'
    | 'danger'
    | 'heal'
    | 'info'
    | 'muted';

const ACCENT_VAR: Record<ButtonAccent, string> = {
    'physical': 'var(--def-physical)',
    'magical': 'var(--def-magical)',
    'impact': 'var(--def-impact)',
    'gold': 'var(--gold)',
    'danger': 'var(--danger)',
    'heal': 'var(--heal)',
    'info': 'var(--info)',
    'muted': 'var(--text-dim)',
};
export type ButtonWidth =
    | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
    | 'full' | 'two-thirds' | 'half' | 'third' | 'quarter';

const WIDTH_COLUMNS: Record<string, number> = {
    'full': 12,
    'two-thirds': 8,
    'half': 6,
    'third': 4,
    'quarter': 3,
};

// The action-bar icon scale, in UI units (1u = 4px): 14 / 18 / 22px.
export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    label: string;
    sublabel?: string;
    // A game value shown at the right edge of the label row.
    value?: string | number;
    // Icon dictionary id from the icon sheet, or an already-built icon
    // node (the action bar uses the latter).
    icon?: IconId;
    iconNode?: ReactNode;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    height?: ButtonHeight;
    // 12-column width split, relative to the button's panel.
    width?: ButtonWidth;
    // The game's only semantic state: this button is selected.
    selected?: boolean;
    accent?: ButtonAccent;
    // Raw-colour escape hatch for legacy action-bar cells.
    accentColor?: string;
    // Action-bar layout additions.
    actionBar?: boolean;
    gridSlot?: number;
    wide?: boolean;
    badge?: ReactNode;
    mark?: ReactNode;
    tip?: string;
};

/**
 * The game button primitive shared by the UI lab and the action bar.
 *
 * Sizes match the action-bar rows (sm 8u, md 10u, lg 12u); width uses a
 * 12-column split of the parent panel. Text buttons fill their assigned
 * columns, icon-only buttons are square. `actionBar` switches the inner
 * class names/layout to the bottom-panel chrome.
 */
export function Button({
    label,
    sublabel,
    value,
    icon,
    iconNode,
    iconOnly = false,
    height = 'md',
    width,
    selected = false,
    disabled = false,
    actionBar = false,
    gridSlot,
    wide = false,
    accent,
    accentColor,
    badge,
    mark,
    tip,
    className = '',
    type = 'button',
    style: styleProp,
    ...rest
}: ButtonProps) {
    const columns = typeof width === 'number' ? width : width ? WIDTH_COLUMNS[width] : 12;
    const classes = [
        'button',
        `button--${height}`,
        iconOnly ? 'button--icon' : '',
        iconOnly && width === undefined ? '' : `button--w-${columns}`,
        selected ? 'button--selected' : '',
        accent || accentColor ? 'button--accent' : '',
        actionBar ? 'action-btn' : '',
        actionBar ? `action-btn--${height}` : '',
        actionBar && selected ? 'action-btn--selected' : '',
        className,
    ].filter(Boolean).join(' ');

    const style: CSSProperties = { ...styleProp };
    if (actionBar && gridSlot) {
        style.gridRow = Math.ceil(gridSlot / 2);
        style.gridColumn = wide ? '1 / span 2' : ((gridSlot - 1) % 2) + 1;
    }
    const accentValue = accent ? ACCENT_VAR[accent] : accentColor;
    if (accentValue) {
        (style as CSSProperties & { '--button-accent'?: string })['--button-accent'] = accentValue;
    }

    const iconSize = height === 'sm' ? 's' : height === 'md' ? 'm' : 'l';
    const iconContent = iconNode ?? (icon ?
        <Icon id={icon} size={iconSize} /> :
        actionBar ? <Icon id="default" size={iconSize} /> : null);

    const checkNode = actionBar && (selected || mark) ?
        <span className="action-btn-check">{mark ?? '✓'}</span> : null;
    const badgeNode = actionBar && badge ?
        <span className="action-btn-badge" title="Level up available">{badge}</span> : null;

    return (
        <button
            {...rest}
            type={type}
            className={classes}
            style={style}
            disabled={disabled}
            aria-label={iconOnly ? label : undefined}
            aria-pressed={selected || undefined}
            title={iconOnly ? label : rest.title}
        >
            {iconContent ? (
                <span className={actionBar ? 'action-btn-slot' : 'button-icon'}>
                    {iconContent}
                </span>
            ) : null}

            {iconOnly ? null : actionBar ? (
                <span className="action-btn-text">
                    <span className="action-btn-label action-btn-title">
                        <span className="action-btn-label-text">{label}</span>
                        {badgeNode}
                        {checkNode}
                    </span>
                    {sublabel ? <span className="action-btn-caption">{sublabel}</span> : null}
                </span>
            ) : (
                <span className="button-content">
                    <span className="button-label-row">
                        <span className="button-label">{label}</span>
                        {value !== undefined ? (
                            <span className="button-value">{value}</span>
                        ) : null}
                    </span>
                    {sublabel ? <span className="button-sublabel">{sublabel}</span> : null}
                </span>
            )}

            {tip ? <span className="ui-tooltip">{tip}</span> : null}
        </button>
    );
}
