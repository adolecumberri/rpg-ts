import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Typography } from '../typography/Typography';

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

const ACCENT_VAR: Record<ButtonAccent, string> = {
    physical: 'var(--def-physical)',
    magical: 'var(--def-magical)',
    impact: 'var(--def-impact)',
    gold: 'var(--gold)',
    danger: 'var(--danger)',
    heal: 'var(--heal)',
    info: 'var(--info)',
    muted: 'var(--text-dim)',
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
    label: ReactNode;
    sublabel?: string;
    // A game value shown at the right edge of the label row.
    value?: string | number;
    // An already-built icon node.
    iconNode?: ReactNode;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    height?: ButtonHeight;
    // Fill the parent's height, thickness included (see .button--fit).
    fit?: boolean;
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
    fit = false,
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
        fit && 'button--fit',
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
            aria-label={iconOnly && typeof label === 'string' ? label : undefined}
            aria-pressed={selected || undefined}
            title={iconOnly && typeof label === 'string' ? label : title}
        >
            {iconNode ? <span className="button-icon">{iconNode}</span> : null}

            {iconOnly ? null : (
                <span className="button-content">
                    <span className="button-label-row">
                        <Typography variant="label" size="inherit" truncate className="button-label">
                            {label}
                        </Typography>
                        {value !== undefined ? (
                            <Typography variant="value" className="button-value">
                                {value}
                            </Typography>
                        ) : null}
                    </span>
                    {sublabel ? (
                        <Typography variant="caption" truncate className="button-sublabel">
                            {sublabel}
                        </Typography>
                    ) : null}
                </span>
            )}
        </button>
    );
}
