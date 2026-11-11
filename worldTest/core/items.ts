import { ItemTable } from './loot/itemTable';
import type { ItemTableEntry } from './loot/itemTable';
import { ITEMS } from './constants/items';

// ---------------------------------------------------------------------------
// The global item table: the runtime dictionary every system resolves
// items through (inventory, loot, shops, saves, the character
// generator). Its single source is the ITEMS constant dictionary in
// constants/items.ts — every entry is registered from there, so the
// references and the definitions can never drift.
// ---------------------------------------------------------------------------
export const DEFAULT_ITEM_TABLE = new ItemTable();

for (const entry of Object.values(ITEMS) as ItemTableEntry[]) {
    DEFAULT_ITEM_TABLE.register(entry);
}
