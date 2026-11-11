import { DEFAULT_ELEMENTS } from '@core';
import type { ElementId, HybridAutoEvent } from '@core';
import { useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';

/**
 * Floating damage numbers. The parent owns the instances and passes
 * their data; each instance rises and fades over its position and
 * reports its end through onDone so the parent can drop it.
 *
 * One object, every case:
 *  - kind: the engine element (or 'heal') decides the color and the
 *    glyph — the icons come straight from DEFAULT_ELEMENTS, so
 *    blunt/pierce/fire/ice reuse the game's own vocabulary.
 *  - crit: the crit icon before the value (a sprite slot later).
 *  - parts: the guinsoo case — several resolved components. The object
 *    shows the FINAL total as one number whose fill is a gradient
 *    split proportionally to each component's share (physical 10 +
 *    arcane 5 reads "15" two-thirds yellow, one-third blue), the same
 *    shape the DamageComposer returns (total + component lines).
 */

export type DamageKind = ElementId | 'heal' | 'barrier';

export type DamagePart = {
    element: DamageKind;
    amount: number;
};

export type FloatingHit = {
    id: number;
    // Single-component hit.
    amount?: number;
    kind?: DamageKind;
    // Composite hit: replaces amount/kind when set.
    parts?: DamagePart[];
    // Crit: shows the crit icon before the value.
    crit?: boolean;
    // A text-only result ('evade' / 'miss'): renders as text instead of
    // a number — the evasion/accuracy prototype's floating feedback.
    text?: 'evade' | 'miss';
    // Position relative to the FloatingDamageLayer's box.
    x: number;
    y: number;
};

// One color per kind. Physical stays warm yellow, arcane (the
// "magical" family) blue, true white/grey, heal green; the physical
// subtypes and the magical elements get their own tone, and the glyph
// (from DEFAULT_ELEMENTS) disambiguates.
const DAMAGE_COLORS: Record<DamageKind, string> = {
    physical: '#f5d442',
    pierce: '#c9d4de',
    blunt: '#c08a5e',
    fire: '#ff7b4a',
    ice: '#8fe3ff',
    lightning: '#fff3b0',
    poison: '#b06ee0',
    arcane: '#7f8cff',
    true: '#e2e2e2',
    heal: '#66bb6a',
    barrier: '#b9b3ad',
};

const HEAL_GLYPH = '✚';
const BARRIER_GLYPH = '▣';

const glyphOf = (kind: DamageKind): string | undefined =>
    kind === 'heal' ? HEAL_GLYPH : kind === 'barrier' ? BARRIER_GLYPH : DEFAULT_ELEMENTS.get(kind)?.icon;

const colorOf = (kind: DamageKind): string => DAMAGE_COLORS[kind] ?? DAMAGE_COLORS.physical;

/** The composite fill: color stops at each component's share of the total. */
function gradientFor(parts: DamagePart[]): string {
    const total = parts.reduce((sum, part) => sum + part.amount, 0);
    if (total <= 0) return '';
    let cursor = 0;
    const stops: string[] = [];
    for (const part of parts) {
        const from = (cursor / total) * 100;
        cursor += part.amount;
        const to = (cursor / total) * 100;
        const color = colorOf(part.element);
        stops.push(`${color} ${from}%`, `${color} ${to}%`);
    }
    return `linear-gradient(to right, ${stops.join(', ')})`;
}

export function FloatingDamage({
    hit,
    onDone,
}: {
    hit: FloatingHit;
    onDone: (id: number) => void;
}) {
    if (hit.text) {
        return (
            <div
                className="floating-damage floating-damage--text"
                style={{ left: hit.x, top: hit.y }}
                onAnimationEnd={() => onDone(hit.id)}
            >
                {hit.text === 'evade' ? 'EVADE' : 'MISS'}
            </div>
        );
    }

    const parts = hit.parts && hit.parts.length > 0 ?
        hit.parts :
        [{ element: hit.kind ?? 'physical', amount: hit.amount ?? 0 }];
    const composite = parts.length > 1;
    const total = parts.reduce((sum, part) => sum + part.amount, 0);
    const sign = parts.every((part) => part.element === 'heal') ? '+' : '-';
    const glyph = composite ? undefined : glyphOf(parts[0].element);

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
            className={`floating-damage${composite ? ' floating-damage--composite' : ''}`}
            style={style}
            onAnimationEnd={() => onDone(hit.id)}
        >
            {hit.crit ? <span className="floating-damage-crit">💥</span> : null}
            {glyph ? <span className="floating-damage-glyph">{glyph}</span> : null}
            <span>{sign}{total}</span>
        </div>
    );
}

/** The positioned container the floating numbers live in. */
export function FloatingDamageLayer({
    hits,
    onDone,
}: {
    hits: FloatingHit[];
    onDone: (id: number) => void;
}) {
    return (
        <div className="floating-damage-layer">
            {hits.map((hit) => (
                <FloatingDamage key={hit.id} hit={hit} onDone={onDone} />
            ))}
        </div>
    );
}

/** One projected floating number for the event handler to place. */
export type FloatingProjection = {
    targetId: string;
    parts: DamagePart[];
    text?: 'evade' | 'miss';
};

/**
 * Project one resolved engine event into the floating numbers every
 * battle screen shows. Kept next to the spawn path so the three screens
 * cannot drift on what a hit means.
 */
export function floatingHitsFor(event: HybridAutoEvent): FloatingProjection[] {
    if (event.note === 'evaded') return [{ targetId: event.targetId, parts: [], text: 'evade' }];
    if (event.note === 'missed') return [{ targetId: event.targetId, parts: [], text: 'miss' }];

    const projections: FloatingProjection[] = [];
    if (event.effects && event.effects.length > 0) {
        for (const effect of event.effects) {
            if (effect.barrierAbsorbed && effect.barrierAbsorbed > 0) {
                projections.push({
                    targetId: effect.targetId,
                    parts: [{ element: 'barrier', amount: Math.round(effect.barrierAbsorbed) }],
                });
            }
            if (effect.heal > 0) {
                projections.push({
                    targetId: effect.targetId,
                    parts: [{ element: 'heal', amount: Math.round(effect.heal) }],
                });
            }
            if (effect.damage > 0) {
                projections.push({
                    targetId: effect.targetId,
                    parts: partsOfDamage(effect.damage, effect.byKind),
                });
            }
        }
        return projections;
    }

    if (event.barrierAbsorbed && event.barrierAbsorbed > 0) {
        projections.push({
            targetId: event.targetId,
            parts: [{ element: 'barrier', amount: Math.round(event.barrierAbsorbed) }],
        });
    }
    if (event.heal && event.heal > 0) {
        projections.push({
            targetId: event.targetId,
            parts: [{ element: 'heal', amount: Math.round(event.heal) }],
        });
    } else if (event.damage > 0) {
        projections.push({
            targetId: event.targetId,
            parts: partsOfDamage(event.damage, event.damageByKind),
        });
    }
    if (event.reflect && event.reflect > 0) {
        projections.push({
            targetId: event.actorId,
            parts: partsOfDamage(event.reflect, event.reflectByKind),
        });
    }
    return projections;
}

/** Project a resolved hit's per-kind damage into floating parts. */
export function partsOfDamage(
    amount: number,
    byKind?: Partial<Record<'physical' | 'magical' | 'true', number>>,
): DamagePart[] {
    const parts: DamagePart[] = [];
    if (byKind?.physical) parts.push({ element: 'physical', amount: Math.round(byKind.physical) });
    if (byKind?.magical) parts.push({ element: 'arcane', amount: Math.round(byKind.magical) });
    if (byKind?.true) parts.push({ element: 'true', amount: Math.round(byKind.true) });
    if (parts.length === 0) parts.push({ element: 'physical', amount: Math.round(amount) });
    return parts;
}

/**
 * Owns the floating-hit list and the two placement paths every battle
 * screen needs: over a unit card, or at explicit page coordinates for
 * the dev benches. Screens keep only their event projection.
 */
export function useFloatingHits(pageRef: RefObject<HTMLElement | null>) {
    const [hits, setHits] = useState<FloatingHit[]>([]);
    const idRef = useRef(0);

    const removeHit = (id: number): void => {
        setHits((previous) => previous.filter((hit) => hit.id !== id));
    };

    const clearHits = (): void => setHits([]);

    const spawnAt = (
        x: number,
        y: number,
        parts: DamagePart[],
        text?: 'evade' | 'miss',
        crit = false,
    ): void => {
        setHits((previous) => [...previous, {
            id: ++idRef.current,
            parts,
            text,
            crit,
            x,
            y,
        }].slice(-40));
    };

    const spawnOver = (
        targetId: string,
        parts: DamagePart[],
        text?: 'evade' | 'miss',
    ): void => {
        const page = pageRef.current;
        if (!page) return;
        const cell = document.querySelector(`[data-unit-id="${targetId}"]`);
        if (!cell) return;
        const rect = cell.getBoundingClientRect();
        const pageRect = page.getBoundingClientRect();
        spawnAt(
            rect.left - pageRect.left + rect.width / 2,
            rect.top - pageRect.top + 8,
            parts,
            text,
        );
    };

    return { hits, removeHit, clearHits, spawnAt, spawnOver };
}
