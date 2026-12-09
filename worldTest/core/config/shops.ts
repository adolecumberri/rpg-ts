// Fixed values for the shops: each shop is content (id, name, and the
// stock it opens with). The remaining stock is session state — a bought
// entry is removed, and an emptied shop closes.

export type ShopStockEntry = {
    itemId: string;
    buyPrice: number;
};

export type ShopDefinition = {
    id: string;
    name: string;
    stock: ShopStockEntry[];
};

export const SHOPS: Record<string, ShopDefinition> = {
    north_settlement_shop: {
        id: 'north_settlement_shop',
        name: 'Settlement Market',
        stock: [
            { itemId: 'knife', buyPrice: 18 },
            { itemId: 'sword', buyPrice: 28 },
            { itemId: 'bow', buyPrice: 30 },
            { itemId: 'staff', buyPrice: 32 },
            { itemId: 'helmet', buyPrice: 20 },
            { itemId: 'shield', buyPrice: 25 },
            { itemId: 'necklace', buyPrice: 15 },
        ],
    },
    camp_shop: {
        id: 'camp_shop',
        name: 'Camp Quartermaster',
        stock: [
            { itemId: 'sickle', buyPrice: 45 },
            { itemId: 'spike_shield', buyPrice: 300 },
            { itemId: 'guinsoo_rageblade', buyPrice: 1200 },
        ],
    },
    farm_shop: {
        id: 'farm_shop',
        name: 'Farm Shop',
        stock: [],
    },
};
