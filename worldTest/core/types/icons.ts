/** The app's icon dictionary. This is the single source of icon ids. */
export const ICON_IDS = [
    'atqFisico',
    'defence',
    'poderMagico',
    'defensaMagica',
    'speed',
    'critChance',
    'critMultiplier',
    'escudo',
    'casco',
    'espada',
    'arco',
    'vara',
    'armadura',
    'bota',
    'atras',
    'eye',
    'mana',
    'turn',
    'default',
] as const;

export type IconId = typeof ICON_IDS[number];

export const DEFAULT_ICON_ID: IconId = 'default';

export function isIconId(value: string): value is IconId {
    return (ICON_IDS as readonly string[]).indexOf(value) !== -1;
}

export function resolveIconId(value?: string): IconId {
    return value && isIconId(value) ? value : DEFAULT_ICON_ID;
}
