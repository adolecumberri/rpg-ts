import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'default' | 'primary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    children: ReactNode;
};

/**
 * The single button primitive. Visual chrome comes from the shared
 * `.button` class; callers choose only variant/size and native button
 * behaviour (click, disabled, form, aria).
 */
export function Button({
    variant = 'default',
    size = 'md',
    loading = false,
    disabled = false,
    className = '',
    children,
    type = 'button',
    ...rest
}: ButtonProps) {
    const classes = [
        'button',
        `button--${size}`,
        variant !== 'default' ? `button--${variant}` : '',
        className,
    ].filter(Boolean).join(' ');

    return (
        <button
            {...rest}
            type={type}
            className={classes}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
        >
            {children}
            {loading ? <span className="button-loading" aria-hidden="true">…</span> : null}
        </button>
    );
}
