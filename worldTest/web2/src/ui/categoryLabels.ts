import type { CategoryId } from '@core';

/** Presentation labels for the shop item categories. */
export const CATEGORY_LABELS: Record<CategoryId, string> = {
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
