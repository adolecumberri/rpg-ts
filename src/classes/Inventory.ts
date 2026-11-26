import type { Character } from './Character';
import { uniqueId } from '../helpers/common.helpers';
import { Item } from './items/Item';

export type InventorySlot = {
    // Instance id for display/selection; the slots map is keyed by item.id.
    id: string;
    item: Item;
    // Copies currently in the bag (not equipped).
    quantity: number;
    // Copies owned overall (available + equipped).
    totalQuantity: number;
};

export class Inventory {
    private slots: Map<string, InventorySlot> = new Map();

    addItem(item: Item, quantity: number = 1): void {
        const existing = this.slots.get(item.id);

        if (existing) {
            existing.quantity += quantity;
            existing.totalQuantity += quantity;
            return;
        }

        this.slots.set(item.id, {
            id: item.id ?? uniqueId(),
            item,
            quantity,
            totalQuantity: quantity,
        });
    }

    getItem(itemId: string): Item | undefined {
        return this.slots.get(itemId)?.item;
    }

    getAllItems(): InventorySlot[] {
        return Array.from(this.slots.values());
    }

    // Items that have at least one available copy (used by the sell UI).
    getAllNotEquippedItems(): InventorySlot[] {
        return Array.from(this.slots.values()).filter(
            (slot) => slot.quantity > 0,
        );
    }

    getItemSlotByItemId(itemId: string): InventorySlot | undefined {
        return this.slots.get(itemId);
    }

    //TODO: pending update the inventory.
    // getAllItemsSortedByCategory(): { [category: string]: InventorySlot[] } {
    //     const sorted: { [category: string]: InventorySlot[] } = {};
    //     for (const slot of this.getAllItems()) {
    //         const category = slot.item.category ?? 'equipment';
    //         if (!sorted[category]) {
    //             sorted[category] = [];
    //         }
    //         sorted[category].push(slot);
    //     }
    //     return sorted;
    // }

    hasItemByDefinitionId(itemId: string): boolean {
        return this.getAllItems().some(
            (slot) => slot.item.definition.id === itemId,
        );
    }

    /**
     * Removes available (not equipped) copies from the bag.
     * The slot is kept while equipped copies remain, so a fully
     * equipped item still shows in the inventory with quantity 0.
     */
    removeItem(itemId: string, quantity: number = 1): boolean {
        const slot = this.slots.get(itemId);
        if (!slot) {
            return false;
        }

        const removed = Math.min(slot.quantity, quantity);
        if (removed <= 0) {
            return false;
        }

        slot.quantity -= removed;
        slot.totalQuantity -= removed;

        if (slot.totalQuantity <= 0) {
            this.slots.delete(itemId);
        }

        return true;
    }

    count(): number {
        return this.slots.size;
    }

    useItem(
        itemId: string,
        target: Character,
    ): boolean {
        const slot = this.slots.get(itemId);
        if (!slot) {
            return false;
        }

        const consumed =
            slot.item.definition.onUse?.(
                slot.item,
                target,
            ) ?? false;

        if (consumed) {
            slot.quantity--;
            slot.totalQuantity--;

            if (slot.totalQuantity <= 0) {
                this.slots.delete(slot.item.id);
            }
        }

        return consumed;
    }

    // Decrements the available count (used when an external system,
    // like an EquipmentManager, equips a copy of this item).
    consumeAvailable(itemId: string, quantity: number = 1): boolean {
        const slot = this.slots.get(itemId);
        if (!slot || slot.quantity < quantity) {
            return false;
        }

        slot.quantity -= quantity;
        return true;
    }

    // Increments the available count (used when an equipped copy
    // comes back to the bag).
    returnAvailable(itemId: string, quantity: number = 1): void {
        const slot = this.slots.get(itemId);
        if (!slot) {
            return;
        }

        slot.quantity = Math.min(slot.totalQuantity, slot.quantity + quantity);
    }

}
