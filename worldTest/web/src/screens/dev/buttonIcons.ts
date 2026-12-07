import type { ActionBarCellWidth } from '../../components/actionBar/ActionBar';
import type { ButtonAccent } from '../../ui/buttons/Button';
import type { IconId } from '../../ui/icons/Icon';

export type IconWidth = ActionBarCellWidth;
export type IconState = 'normal' | 'selected' | 'disabled';

export const ICON_WIDTH_OPTIONS: { value: IconWidth; label: string }[] = [
    { value: 'icon', label: 'Icon only' },
    { value: 'full', label: 'Full' },
    { value: 'half', label: 'Half' },
    { value: 'quarter', label: 'Quarter' },
    { value: 'fifth', label: 'Fifth' },
];

export const ICON_POOL: { id: IconId; label: string }[] = [
    { id: 'espada', label: 'Sword' },
    { id: 'escudo', label: 'Shield' },
    { id: 'poderMagico', label: 'Magic' },
    { id: 'mana', label: 'Mana' },
    { id: 'casco', label: 'Helmet' },
    { id: 'bota', label: 'Boots' },
    { id: 'eye', label: 'Eye' },
    { id: 'turn', label: 'Turn' },
    { id: 'atqFisico', label: 'Phys attack' },
    { id: 'defence', label: 'Defence' },
    { id: 'defensaMagica', label: 'Magic defence' },
    { id: 'speed', label: 'Speed' },
    { id: 'critChance', label: 'Crit chance' },
    { id: 'critMultiplier', label: 'Crit multiplier' },
    { id: 'arco', label: 'Bow' },
    { id: 'vara', label: 'Staff' },
    { id: 'armadura', label: 'Armor' },
    { id: 'atras', label: 'Back' },
];

export const ACCENTS: ButtonAccent[] = [
    'physical', 'magical', 'impact', 'gold',
    'danger', 'heal', 'info', 'muted',
];

export const ICON_STATES: IconState[] = ['normal', 'selected', 'disabled'];

// 0-based slots. Slot 4 is the fifth button in the grid, so Back is
// always in the fifth place while the other icons stay movable.
export const FIXED_SLOTS: Record<number, IconId> = { 4: 'atras' };

export const ICON_BY_ID = new Map(ICON_POOL.map((item) => [item.id, item]));

export type IconSet = {
    icons: { id: IconId; label: string }[];
    states: IconState[];
    accent: ButtonAccent;
};

/** Initial icons: Back pinned to slot 4, the rest in pool order. */
export function initialIconSet(): IconSet {
    const movable = ICON_POOL.filter((item) => !Object.values(FIXED_SLOTS).includes(item.id));
    return {
        icons: ICON_POOL.map((_, index) =>
            FIXED_SLOTS[index] ? ICON_BY_ID.get(FIXED_SLOTS[index])! : movable.shift()!),
        states: ICON_POOL.map(() => 'normal'),
        accent: 'gold',
    };
}

/** Shuffles the movable icons and randomizes their states and accent. */
export function randomizeIconSet(): IconSet {
    const fixedIds = new Set(Object.values(FIXED_SLOTS));
    const movable = ICON_POOL.filter((item) => !fixedIds.has(item.id));
    for (let i = movable.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [movable[i], movable[j]] = [movable[j], movable[i]];
    }
    return {
        icons: ICON_POOL.map((_, index) =>
            FIXED_SLOTS[index] ? ICON_BY_ID.get(FIXED_SLOTS[index])! : movable.shift()!),
        states: ICON_POOL.map(() =>
            ICON_STATES[Math.floor(Math.random() * ICON_STATES.length)]),
        accent: ACCENTS[Math.floor(Math.random() * ACCENTS.length)],
    };
}
