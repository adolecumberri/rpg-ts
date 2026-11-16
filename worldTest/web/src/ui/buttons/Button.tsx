import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    label: string;
    sublabel?: string;
    // Optional leading icon. The icon is the caller's node; the button
    // only owns its slot.
    icon?: ReactNode;
    // Square button with no text; `label` becomes the accessible name.
    iconOnly?: boolean;
    size?: ButtonSize;
    // The game's only semantic state: this button is the selected one.
    selected?: boolean;
};

/**
 * The game button primitive.
 *
 * Sizes match the three action-bar rows (sm 8u, md 10u, lg 12u); text
 * buttons fill their panel cell and icon-only buttons are square. There
 * are no primary/danger variants: colour communicates state, not role.
 */
export function Button({
    label,
    sublabel,
    icon,
    iconOnly = false,
    size = 'md',
    selected = false,
    disabled = false,
    className = '',
    type = 'button',
    ...rest
}: ButtonProps) {
    const classes = [
        'button',
        `button--${size}`,
        iconOnly ? 'button--icon' : '',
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
            {icon ? <span className="button-icon">{icon}</span> : null}
            {iconOnly ? null : (
                <span className="button-content">
                    <span className="button-label">{label}</span>
                    {sublabel ? <span className="button-sublabel">{sublabel}</span> : null}
                </span>
            )}
        </button>
    );
}
