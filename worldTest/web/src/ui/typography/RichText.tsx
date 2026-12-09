import type { CSSProperties, ReactNode } from 'react';
import { COMBAT_DAMAGE_COLOR_VAR } from '../../constants/combat';
import { Typography } from './Typography';
import type { TypographyColor, TypographyVariant } from './Typography';

const DEF_TAG_COLOR: Readonly<Record<string, string>> = {
    // Combat/damage tags reuse the exact floating damage popup palette.
    ...COMBAT_DAMAGE_COLOR_VAR,
    magical: COMBAT_DAMAGE_COLOR_VAR.arcane,
    // Non-damage stat/effect markup tags.
    impact: 'var(--def-impact)',
    gold: 'var(--def-gold)',
    hp: 'var(--def-hp)',
    mana: 'var(--def-mana)',
    armor: 'var(--def-armor)',
    mr: 'var(--def-mr)',
    speed: 'var(--def-speed)',
};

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
        const colorVar = DEF_TAG_COLOR[tag];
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
 * (`[physical]`, `[magical]`, `[speed]`, `[armor]`, etc.) via `--def-*` tokens.
 */
export function RichText({
    text,
    variant = 'body',
    color = 'text',
    truncate = false,
    className,
}: {
    text: string;
    variant?: TypographyVariant;
    color?: TypographyColor;
    truncate?: boolean;
    className?: string;
}) {
    return (
        <Typography variant={variant} color={color} truncate={truncate} className={className}>
            {parseMarkup(text)}
        </Typography>
    );
}
