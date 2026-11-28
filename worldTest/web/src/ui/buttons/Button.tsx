import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

export type ButtonHeight = 'sm' | 'md' | 'lg';

// The semantic accent palette. Any other colour must use accentColor
// as a deliberate escape hatch.
export type ButtonAccent =
    | 'physical'
    | 'magical'
    | 'impact'
    | 'gold'
    | 'danger'
    | 'heal'
    | 'info'
    | 'muted';

// Each token has a hex fallback (the values from style.css), so an accent
// still looks right while those tokens are commented out in :root.
const ACCENT_VAR: Record<ButtonAccent, string> = {
    'physical': 'var(--def-physical, #ff8c34)',
    'magical': 'var(--def-magical, #7a6dff)',
    'impact': 'var(--def-impact, #f2ca50)',
    'gold': 'var(--gold, #f5b942)',
    'danger': 'var(--danger, #ef5350)',
    'heal': 'var(--heal, #66bb6a)',
    'info': 'var(--info, #60a5fa)',
    'muted': 'var(--text-dim, #99907c)',
};

export type ButtonWidth =
    | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
    | 'full' | 'two-thirds' | 'half' | 'third' | 'quarter';

const WIDTH_COLUMNS: Record<Exclude<ButtonWidth, number>, number> = {
    'full': 12,
    'two-thirds': 8,
    'half': 6,
    'third': 4,
    'quarter': 3,
};

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    label: string;
    sublabel?: string;
    // A game value shown at the right edge of the label row.
    value?: string | number;
    // An already-built icon node (the Icon primitive lands separately).
    iconNode?: ReactNode;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    height?: ButtonHeight;
    // 12-column width split, relative to the button's panel.
    width?: ButtonWidth;
    // The game's only semantic state: this button is selected.
    selected?: boolean;
    accent?: ButtonAccent;
    // Raw-colour escape hatch.
    accentColor?: string;
};

// Inline style plus the custom properties the CSS reads.
type ButtonStyle = CSSProperties & {
    '--button-accent'?: string;
    '--button-cols'?: number;
};

function resolveColumns(width: ButtonWidth | undefined): number | undefined {
    if (width === undefined) return undefined;
    return typeof width === 'number' ? width : WIDTH_COLUMNS[width];
}

/**
 * The game button primitive. Sizes match the action-bar rows
 * (sm 8u, md 10u, lg 12u); width uses a gap-aware 12-column split of the
 * parent panel. Text buttons fill their panel unless a width is given,
 * icon-only buttons are square unless a width is given.
 */
export function Button({
    label,
    sublabel,
    value,
    iconNode,
    iconOnly = false,
    height = 'md',
    width,
    selected = false,
    disabled = false,
    accent,
    accentColor,
    className,
    type = 'button',
    title,
    style: styleProp,
    ...rest
}: ButtonProps) {
    const columns = resolveColumns(width);
    const accentValue = accent ? ACCENT_VAR[accent] : accentColor;

    const classes = [
        'button',
        `button--${height}`,
        iconOnly && 'button--icon',
        columns !== undefined && 'button--cols',
        selected && 'button--selected',
        accentValue && 'button--accent',
        className,
    ].filter(Boolean).join(' ');

    const style: ButtonStyle = { ...styleProp };
    if (columns !== undefined) style['--button-cols'] = columns;
    if (accentValue) style['--button-accent'] = accentValue;

    return (
        <button
            {...rest}
            type={type}
            className={classes}
            style={style}
            disabled={disabled}
            aria-label={iconOnly ? label : undefined}
            aria-pressed={selected || undefined}
            title={iconOnly ? label : title}
        >
            {iconNode ? <span className="button-icon">{iconNode}</span> : null}

            {iconOnly ? null : (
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
        </button>
    );
}