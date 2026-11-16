import type { ButtonHTMLAttributes } from 'react';
import { Icon } from '../../components/chrome/Icon';
import type { IconId } from '../../components/chrome/Icon';

export type ButtonSize = 'sm' | 'md' | 'lg';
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

const ICON_SIZE: Record<ButtonSize, number> = {
    sm: 3,
    md: 3.5,
    lg: 4,
};

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    label: string;
    sublabel?: string;
    // A game value shown at the right edge of the label row.
    value?: string | number;
    // Icon dictionary id from the icon sheet (not an emoji).
    icon?: IconId;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    size?: ButtonSize;
    // 12-column width split, relative to the button's panel.
    width?: ButtonWidth;
    // The game's only semantic state: this button is the selected one.
    selected?: boolean;
};

/**
 * The game button primitive.
 *
 * Sizes match the three action-bar rows (sm 8u, md 10u, lg 12u); width
 * uses a 12-column split of the parent panel. Text buttons fill their
 * assigned columns, icon-only buttons are square. There are no
 * primary/danger variants: colour communicates state, not role.
 */
export function Button({
    label,
    sublabel,
    value,
    icon,
    iconOnly = false,
    size = 'md',
    width = 12,
    selected = false,
    disabled = false,
    className = '',
    type = 'button',
    ...rest
}: ButtonProps) {
    const columns = typeof width === 'number' ? width : WIDTH_COLUMNS[width];
    const classes = [
        'button',
        `button--${size}`,
        iconOnly ? 'button--icon' : `button--w-${columns}`,
        selected ? 'button--selected' : '',
        className,
    ].filter(Boolean).join(' ');

    return (
        <button
            {...rest}
            type={type}
            className={classes}
            disabled={disabled}
            aria-label={iconOnly ? label : undefined}
            aria-pressed={selected || undefined}
            title={iconOnly ? label : rest.title}
        >
            {icon ? (
                <span className="button-icon">
                    <Icon id={icon} size={iconOnly ? ICON_SIZE[size] + 1 : ICON_SIZE[size]} />
                </span>
            ) : null}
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
