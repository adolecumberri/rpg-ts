import type { CSSProperties, ReactNode } from 'react';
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

export type TypographySize =
    | 'xs'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | '2xl'
    | 'inherit';

export type TypographyTag =
    | 'span'
    | 'p'
    | 'div'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'label'
    | 'strong'
    | 'em';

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

export type TypographyProps = {
    variant?: TypographyVariant;
    /** Overrides the variant's colour. Without it, label and body inherit from their parent. */
    color?: TypographyColor;
    /** Overrides the variant's font size using `--text-*` tokens, or `'inherit'` to follow the parent. */
    size?: TypographySize;
    /** One line with an ellipsis (line box keeps room for descenders). */
    truncate?: boolean;
    /** Semantic HTML element to render (defaults to `'span'`). */
    as?: TypographyTag;
    id?: string;
    title?: string;
    className?: string;
    style?: CSSProperties;
    children?: ReactNode;
};

type TypographyStyle = CSSProperties & { '--typo-color'?: string };

/**
 * The game text roles. `variant` picks the role, `color` and `size` override it.
 */
export function Typography({
    variant = 'body',
    color,
    size,
    truncate = false,
    as = 'span',
    id,
    title,
    className,
    style: styleProp,
    children,
}: TypographyProps) {
    const Tag = as;
    const style: TypographyStyle = { ...styleProp };
    if (color) style['--typo-color'] = COLOR_VAR[color];

    const classes = [
        'typography',
        `typography--${variant}`,
        size && `typography--size-${size}`,
        truncate && 'typography--truncate',
        className,
    ].filter(Boolean).join(' ');

    return (
        <Tag id={id} title={title} className={classes} style={style}>
            {children}
        </Tag>
    );
}
