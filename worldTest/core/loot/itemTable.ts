import { Item } from '../../../src';
import type { WorldItem } from '../types/items';
import type { ItemTableEntry } from '../types/items';


export class ItemTable {
    private entries: Map<string, ItemTableEntry> = new Map();

    register(entry: ItemTableEntry): void {
        if (this.entries.has(entry.id)) {
            throw new Error(`Item '${entry.id}' is already registered.`);
        }
        this.entries.set(entry.id, entry);
    }

    has(id: string): boolean {
        return this.entries.has(id);
    }

    get(id: string): ItemTableEntry | undefined {
        return this.entries.get(id);
    }

    getAll(): ItemTableEntry[] {
        return Array.from(this.entries.values());
    }

    createItem(id: string): WorldItem {
        const entry = this.entries.get(id);
        if (!entry) {
            throw new Error(`Item '${id}' is not registered in the item table.`);
        }
        return new Item({ ...entry }) as WorldItem;
    }
}
