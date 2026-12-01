import type { ComponentPropsWithoutRef, CSSProperties, ElementType, ReactNode } from 'react';
import './Typography.css';

export type TypographyVariant =
    | 'title'
    | 'subtitle'
    | 'label'
    | 'body'
    | 'caption'
    | 'value';

export type TypographyColor =
    | 'accent'
    | 'text'
    | 'muted'
    | 'accent2'
    | 'danger'
    | 'heal'
    | 'hp'
    | 'xp'
    | 'lv'
    | 'gold';

const COLOR_VAR: Record<TypographyColor, string> = {
    accent: 'var(--accent)',
    text: 'var(--text)',
    muted: 'var(--muted)',
    accent2: 'var(--accent-2)',
    danger: 'var(--danger)',
    heal: 'var(--heal)',
    hp: 'var(--hp)',
    xp: 'var(--xp)',
    lv: 'var(--lv)',
    gold: 'var(--gold)',
};

type OwnProps<T extends ElementType> = {
    variant?: TypographyVariant;
    // Overrides the variant's colour. Without it, label and body INHERIT the
    // colour of their parent (so they follow a selected or disabled button).
    color?: TypographyColor;
    // 'inherit' takes the font size from the parent (text inside a button
    // follows the button's size) instead of the variant's.
    size?: 'inherit';
    // One line with an ellipsis. The line box keeps room for descenders.
    truncate?: boolean;
    as?: T;
    className?: string;
    children?: ReactNode;
};

export type TypographyProps<T extends ElementType = 'span'> =
    OwnProps<T> & Omit<ComponentPropsWithoutRef<T>, keyof OwnProps<T>>;

type TypographyStyle = CSSProperties & { '--typo-color'?: string };

/**
 * The game text roles. `variant` picks the role, `color` overrides it.
 * Any native prop of the rendered element (id, title, aria-*, href...) goes
 * through, typed against `as`.
 */
export function Typography<T extends ElementType = 'span'>({
    variant = 'body',
    color,
    size,
    truncate = false,
    as,
    className,
    style: styleProp,
    children,
    ...rest
}: TypographyProps<T>) {
    const Tag: ElementType = as ?? 'span';
    const style: TypographyStyle = { ...(styleProp as CSSProperties | undefined) };
    if (color) style['--typo-color'] = COLOR_VAR[color];

    const classes = [
        'typography',
        `typography--${variant}`,
        size === 'inherit' && 'typography--inherit-size',
        truncate && 'typography--truncate',
        className,
    ].filter(Boolean).join(' ');

    return (
        <Tag {...rest} className={classes} style={style}>
            {children}
        </Tag>
    );
}
