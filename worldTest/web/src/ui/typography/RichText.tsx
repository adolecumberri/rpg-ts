import type { CSSProperties, ReactNode } from 'react';
import { richTagColorOf } from '../../constants/stats';
import { Typography } from './Typography';
import type { TypographyColor, TypographySize, TypographyVariant } from './Typography';

const TAG_PATTERN = /\[([a-z]+)\]([\s\S]*?)\[\/\1\]/g;

function parseMarkup(text: string): ReactNode[] {
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    let key = 0;
    TAG_PATTERN.lastIndex = 0;

    let match = TAG_PATTERN.exec(text);
    while (match !== null) {
        if (match.index > lastIndex) {
            nodes.push(text.slice(lastIndex, match.index));
        }
        const tag = match[1];
        const inner = match[2];
        const colorVar = richTagColorOf(tag);
        if (colorVar) {
            const style = { '--typo-color': colorVar } as CSSProperties;
            nodes.push(
                <Typography key={key++} variant="body" size="inherit" style={style}>
                    {inner}
                </Typography>,
            );
        } else {
            nodes.push(inner);
        }
        lastIndex = match.index + match[0].length;
        match = TAG_PATTERN.exec(text);
    }

    if (lastIndex < text.length) {
        nodes.push(text.slice(lastIndex));
    }
    return nodes;
}

/**
 * Renders game descriptions containing `[tag]...[/tag]` definition markup
 * (`[physical]`, `[magical]`, `[armor]`, `[mr]`, `[crit]`, `[speed]`, etc.)
 * via the single palette in `constants/stats.ts`.
 */
export function RichText({
    text,
    variant = 'body',
    color = 'text',
    size,
    truncate = false,
    className,
}: {
    text: string;
    variant?: TypographyVariant;
    color?: TypographyColor;
    size?: TypographySize;
    truncate?: boolean;
    className?: string;
}) {
    return (
        <Typography variant={variant} color={color} size={size} truncate={truncate} className={className}>
            {parseMarkup(text)}
        </Typography>
    );
}
