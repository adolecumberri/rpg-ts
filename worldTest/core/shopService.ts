import type { Team } from '../../src';
import type { ItemTable } from './loot/itemTable';
import { SHOPS, getShop } from './config/shops';
import type { ShopEntry } from './types';
import { buyItem, sellItem } from './shop';

// ---------------------------------------------------------------------------
// Shop state and transactions: which entries are still in stock, the
// entries a shop exposes, and the buy/sell commands. The WorldSession
// delegates here so shop stock is not another pile of fields on the
// session god object.
// ---------------------------------------------------------------------------

export type SavedShopStock = {
    shopId: string;
    remaining: string[];
};

export class ShopService {
    // Remaining stock per shop (bought entries are removed; an emptied
    // shop closes). Initialized from the SHOPS content.
    private stock = new Map<string, string[]>();

    constructor(
        private readonly teamOf: () => Team,
        private readonly itemTable: ItemTable,
    ) {
        for (const shop of Object.values(SHOPS)) {
            this.stock.set(shop.id, shop.stock.map((entry) => entry.itemId));
        }
    }

    entries(shopId: string): ShopEntry[] {
        const shop = getShop(shopId);
        const remaining = this.stock.get(shopId) ?? [];
        if (!shop) return [];

        const entries: ShopEntry[] = [];
        for (const stock of shop.stock) {
            if (remaining.indexOf(stock.itemId) === -1) continue;
            if (!this.itemTable.has(stock.itemId)) continue;
            const item = this.itemTable.createItem(stock.itemId);
            entries.push({ item, buyPrice: stock.buyPrice, sellPrice: item.sellValue });
        }
        return entries;
    }

    /** True when the shop has nothing left to sell. */
    closed(shopId: string): boolean {
        return this.entries(shopId).length === 0;
    }

    buy(shopId: string, entry: ShopEntry): { ok: true; message: string } | {
        ok: false;
        message: string;
        reason: string;
        code: 'no_gold' | 'inventory_full' | 'sold_out';
    } {
        const remaining = this.stock.get(shopId);
        if (!remaining || remaining.indexOf(entry.item.id) === -1) {
            return {
                ok: false,
                message: 'That item is sold out.',
                reason: 'That item is sold out.',
                code: 'sold_out',
            };
        }
        const result = buyItem(this.teamOf(), entry);
        if (result === 'ok') {
            this.stock.set(
                shopId,
                remaining.filter((itemId) => itemId !== entry.item.id),
            );
            return { ok: true, message: `Purchased ${entry.item.name}.` };
        }
        const message = result === 'inventory_full' ? 'Inventory is full.' : 'Not enough gold.';
        return { ok: false, message, reason: message, code: result };
    }

    sell(itemId: string): { ok: true; message: string } | {
        ok: false;
        message: string;
        reason: string;
        code: string;
    } {
        if (!sellItem(this.teamOf(), itemId)) {
            return {
                ok: false,
                message: 'No available copies to sell.',
                reason: 'No available copies to sell.',
                code: 'no-copies',
            };
        }
        return { ok: true, message: 'Item sold.' };
    }

    snapshot(): SavedShopStock[] {
        return Array.from(this.stock).map(([shopId, remaining]) => ({ shopId, remaining }));
    }

    /** Restores saved stock, dropping unknown shops/items and duplicates. */
    restore(saved: SavedShopStock[]): void {
        for (const entry of saved) {
            if (!getShop(entry.shopId)) continue;
            const valid: string[] = [];
            for (const itemId of entry.remaining) {
                if (this.itemTable.has(itemId) && valid.indexOf(itemId) === -1) {
                    valid.push(itemId);
                }
            }
            this.stock.set(entry.shopId, valid);
        }
    }
}
