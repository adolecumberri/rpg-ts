import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { DEFAULT_ELEMENTS } from '@core';
import type { ElementId, HybridAutoEvent } from '@core';
import {
    COMBAT_DAMAGE_COLOR_VAR,
    COMBAT_FLOATING_MAX,
    COMBAT_GLYPHS,
} from '../../constants/combat';

export type DamageKind = ElementId | 'heal' | 'barrier';

export type DamagePart = {
    element: DamageKind;
    amount: number;
};

export type FloatingHit = {
    id: number;
    amount?: number;
    kind?: DamageKind;
    parts?: DamagePart[];
    crit?: boolean;
    text?: 'evade' | 'miss';
    x: number;
    y: number;
};

export type FloatingProjection = {
    targetId: string;
    parts: DamagePart[];
    text?: 'evade' | 'miss';
};

export function glyphOf(kind: DamageKind): string | undefined {
    if (kind === 'heal') return COMBAT_GLYPHS.heal;
    if (kind === 'barrier') return COMBAT_GLYPHS.barrier;
    return DEFAULT_ELEMENTS.get(kind)?.icon;
}

export function colorOf(kind: DamageKind): string {
    return COMBAT_DAMAGE_COLOR_VAR[kind] ?? COMBAT_DAMAGE_COLOR_VAR.physical;
}

/** Proportional multi-stop linear gradient for composite damage numbers. */
export function gradientFor(parts: DamagePart[]): string {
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

/** Projects a resolved engine combat event into floating number descriptors. */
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

/** Scale-aware floating hit manager anchored to an arena container ref. */
export function useFloatingHits(stageRef: RefObject<HTMLElement | null>) {
    const [hits, setHits] = useState<FloatingHit[]>([]);
    const idRef = useRef(0);

    const removeHit = useCallback((id: number) => {
        setHits((previous) => previous.filter((hit) => hit.id !== id));
    }, []);

    const clearHits = useCallback(() => setHits([]), []);

    const spawnAt = useCallback((
        x: number,
        y: number,
        parts: DamagePart[],
        text?: 'evade' | 'miss',
        crit = false,
    ) => {
        setHits((previous) => [...previous, {
            id: ++idRef.current,
            parts,
            text,
            crit,
            x,
            y,
        }].slice(-COMBAT_FLOATING_MAX));
    }, []);

    const spawnOver = useCallback((
        targetId: string,
        parts: DamagePart[],
        text?: 'evade' | 'miss',
    ) => {
        const stage = stageRef.current;
        if (!stage) return;
        const cell = stage.querySelector(`[data-unit-id="${targetId}"]`);
        if (!cell) return;
        const rect = cell.getBoundingClientRect();
        const stageRect = stage.getBoundingClientRect();
        const scaleX = stage.clientWidth > 0 ? stageRect.width / stage.clientWidth : 1;
        const scaleY = stage.clientHeight > 0 ? stageRect.height / stage.clientHeight : 1;
        spawnAt(
            (rect.left - stageRect.left + rect.width / 2) / scaleX,
            (rect.top - stageRect.top) / scaleY + 8,
            parts,
            text,
        );
    }, [stageRef, spawnAt]);

    return { hits, removeHit, clearHits, spawnAt, spawnOver };
}
