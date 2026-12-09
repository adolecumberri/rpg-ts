import type { CSSProperties } from 'react';
import { colorOf, gradientFor } from '../../state/combat';
import type { FloatingHit } from '../../state/combat';
import { Typography } from '../../ui/typography/Typography';

function FloatingDamage({
    hit,
    onDone,
}: {
    hit: FloatingHit;
    onDone: (id: number) => void;
}) {
    if (hit.text) {
        return (
            <div
                className="combat-floating combat-floating--text"
                style={{ left: hit.x, top: hit.y }}
                onAnimationEnd={() => onDone(hit.id)}
            >
                <Typography variant="label" size="inherit">
                    {hit.text === 'evade' ? 'EVADE' : 'MISS'}
                </Typography>
            </div>
        );
    }

    const parts = hit.parts && hit.parts.length > 0 ?
        hit.parts :
        [{ element: hit.kind ?? 'physical', amount: hit.amount ?? 0 }];
    const composite = parts.length > 1;
    const total = parts.reduce((sum, part) => sum + part.amount, 0);
    const sign = parts.every((part) => part.element === 'heal') ? '+' : '-';

    const style: CSSProperties = { left: hit.x, top: hit.y };
    if (composite) {
        style.backgroundImage = gradientFor(parts);
        style.WebkitBackgroundClip = 'text';
        style.backgroundClip = 'text';
    } else {
        style.color = colorOf(parts[0].element);
    }

    return (
        <div
            className={`combat-floating${composite ? ' combat-floating--composite' : ''}`}
            style={style}
            onAnimationEnd={() => onDone(hit.id)}
        >
            <Typography variant="value" size="inherit">
                {sign}{total}
            </Typography>
        </div>
    );
}

/** Positioned overlay container for floating combat feedback numbers. */
export function FloatingDamageLayer({
    hits,
    onDone,
}: {
    hits: readonly FloatingHit[];
    onDone: (id: number) => void;
}) {
    return (
        <div className="combat-floating-layer">
            {hits.map((hit) => (
                <FloatingDamage key={hit.id} hit={hit} onDone={onDone} />
            ))}
        </div>
    );
}
