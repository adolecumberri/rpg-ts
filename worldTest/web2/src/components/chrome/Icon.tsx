import type { CSSProperties } from 'react';
import { iconStyleOf } from '../../assets/icons';
import type { IconId } from '../../assets/icons';

export type { IconId };

export type IconSize = 's' | 'm' | 'l';

/** A sheet icon id, a vector, a material symbol, an image or text. */
export type IconSource =
    | IconId
    | { svg: string; color?: string }
    | { symbol: string; color?: string }
    | { src: string; alt?: string }
    | { text: string; color?: string };

const UI_SIZE: Record<IconSize, number> = {
    s: 3.5,
    m: 4.5,
    l: 5.5,
};

export type IconProps = {
    // Canonical source. `id` is the legacy shortcut for sheet icons.
    source?: IconSource;
    id?: string;
    // Button size ladder: s/m/l. A number is accepted while the old
    // screens migrate to the semantic sizes.
    size?: IconSize | number;
    title?: string;
    className?: string;
};

/**
 * The one icon element. It owns sheet icons, SVG vectors, Material
 * Symbols, images and text glyphs. Dimensions live in icons.css; the
 * sheet background data is supplied by the icon dictionary.
 */
export function Icon({
    source,
    id,
    size = 'm',
    title,
    className = '',
}: IconProps) {
    const semantic: IconSize = typeof size === 'number' ?
        (size <= 3 ? 's' : size <= 4 ? 'm' : 'l') :
        size;
    const resolved = (source ?? id ?? 'default') as IconSource;
    const classes = ['icon', `icon--${semantic}`, className].filter(Boolean).join(' ');

    if (typeof resolved === 'string') {
        const sizeUI = typeof size === 'number' ? size : UI_SIZE[semantic];
        const { width, height, ...background } = iconStyleOf(resolved, sizeUI);
        const sizeStyle = typeof size === 'number' ? { width, height } : {};
        return (
            <span
                className={`${classes} icon--sheet`}
                style={{ ...background, ...sizeStyle } as CSSProperties}
                aria-hidden={title ? undefined : 'true'}
                title={title}
            />
        );
    }

    if ('svg' in resolved) {
        return (
            <span className={`${classes} icon--svg`} aria-hidden="true">
                <svg
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    style={{ color: resolved.color ?? 'currentColor' }}
                >
                    <path d={resolved.svg} />
                </svg>
            </span>
        );
    }

    if ('symbol' in resolved) {
        return (
            <span
                className={`${classes} icon--symbol material-symbol`}
                style={{ color: resolved.color ?? 'currentColor' }}
                aria-hidden="true"
                title={title}
            >
                {resolved.symbol}
            </span>
        );
    }

    if ('src' in resolved) {
        return (
            <span className={`${classes} icon--img`}>
                <img src={resolved.src} alt={resolved.alt ?? ''} />
            </span>
        );
    }

    return (
        <span
            className={`${classes} icon--text`}
            style={{ color: resolved.color }}
            aria-hidden="true"
        >
            {resolved.text}
        </span>
    );
}
