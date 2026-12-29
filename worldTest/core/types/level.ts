type Enumerate<N extends number, Acc extends number[] = []> =
    Acc['length'] extends N ? Acc[number] : Enumerate<N, [...Acc, Acc['length']]>;

/** Strongly typed level capped between 1 and 100. */
export type Level = Exclude<Enumerate<101>, 0>;

export const MIN_LEVEL: Level = 1;
export const MAX_LEVEL: Level = 100;

export function isLevel(value: unknown): value is Level {
    return typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= MIN_LEVEL &&
        value <= MAX_LEVEL;
}

export function clampLevel(value: number): Level {
    if (!Number.isFinite(value)) return MIN_LEVEL;
    const clamped = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(value)));
    return clamped as Level;
}
