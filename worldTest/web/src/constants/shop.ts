import type { CategoryId } from '@core';

export const SHOP_MODES = [
    { id: 'buy', label: 'Buy' },
    { id: 'sell', label: 'Sell' },
] as const;

export type ShopModeId = typeof SHOP_MODES[number]['id'];

/** Presentation labels for shop item categories. */
export const SHOP_CATEGORY_LABELS: Record<CategoryId, string> = {
    equipment: 'Equipment',
    weapon: 'Weapons',
    magic_weapon: 'Magic Weapons',
    ranged_weapon: 'Ranged Weapons',
    armor: 'Armor',
    consumable: 'Consumables',
    quest: 'Quest Items',
    key: 'Keys',
    utility: 'Utility',
};
