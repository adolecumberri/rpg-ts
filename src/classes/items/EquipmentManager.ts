import type { Character } from '../Character';
import { Item } from './Item'; export type EquipmentSlot =
    | 'weapon'
    | 'armor'
    | 'accessory'
    | 'bag';

export class EquipmentManager {
    private slots: Partial<Record<EquipmentSlot, Item>> = {};

    private slotFor(item: Item): EquipmentSlot {

        // controlar que el item es equipable

        const kind = item.definition.loadoutSlot;
        if (!kind) {
            throw new Error(
                `${item.name} has no equipment slot`,
            );
        }
        if (kind === 'weapon') return 'weapon';
        if (kind === 'accessory') return 'accessory';
        return 'armor';
    }

    equipOrReplace(item: Item, target: Character) {
        const slot = this.slotFor(item);
        const oldItem = this.slots[slot];

        if (oldItem) {
            oldItem.unequip(target);
        }

        item.equip(target);
        this.slots[slot] = item;
    }

    unequip(slot: EquipmentSlot, target: Character) {
        const item = this.slots[slot];
        if (item) {
            item.unequip(target);
        }
        delete this.slots[slot];
    }

    get(slot: EquipmentSlot) {
        return this.slots[slot];
    }

    getAllSlots(): Partial<Record<EquipmentSlot, Item>> {
        return { ...this.slots };
    }

    getEquippedItems(): Item[] {
        return Object
            .values(this.slots)
            .filter(Boolean) as Item[];
    }
}
