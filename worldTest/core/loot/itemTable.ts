import { Item } from '../../../src';
import type { Character } from '../../../src';
import type { ItemCategory, ItemEffect, ItemElement } from '../../../src';
import type { EquipmentSlot } from '../../../src';
import type { ItemAttackContext, ItemHitContext } from '../damage/general';
import type { DamageComponent } from '../damage/composer';
import type { ImpactProc } from '../damage/impact';

/**
 * Data-driven item definition. ITEMS are created from these entries
 * instead of hardcoded factories, so the table can be extended
 * (loot, shops, quests...) without writing code.
 */
export type ItemTableEntry = {
    id: string;
    name: string;
    description?: string;
    category?: ItemCategory;
    slot?: EquipmentSlot;
    effects?: ItemEffect[];
    elements?: ItemElement[];
    // Weapon logic hook: runs on every basic attack of the bearer and
    // may add/scale/duplicate damage components using both combatants'
    // stats and per-item state.
    onAttack?: (context: ItemAttackContext) => DamageComponent[];
    // On-hit hook: runs after an attack that landed with damage > 0
    // (reactions already resolved), e.g. applying Bleeding.
    onHit?: (context: ItemHitContext) => void;
    // The attack reach the weapon grants its bearer (swords short,
    // bows long, spells default to all).
    rangeOf?: 'short' | 'long' | 'all';
    // The weapon type a Job must allow to wield this (sword/bow/staff/knife).
    weaponType?: 'sword' | 'bow' | 'staff' | 'knife';
    // The loadout slot the item occupies (weapon/shield/helmet/
    // clothes/accessory).
    loadoutSlot?: 'weapon' | 'shield' | 'helmet' | 'clothes' | 'accessory';
    // How many hands the item occupies: 1 = one-handed, 2 = two-handed.
    hands?: 1 | 2;
    // How many arms a weapon occupies: 1 = one-handed, 2 = two-handed.
    arms?: 1 | 2;
    // The icon dictionary id (web assets/icons.ts) the item renders
    // with; unknown ids fall back to the default icon.
    icon?: string;
    onEquip?: (self: Item, target: Character) => void;
    onUnequip?: (self: Item, target: Character) => void;
    // Bags add inventory slots to the party capacity.
    bagSlots?: number;
    // Impact pipeline: damage added once per impact hit the bearer's
    // attacks apply (Guinsoo: +6 physical / +6 magical).
    impactBonus?: { physical?: number; magical?: number };
    // Impact pipeline: counter-driven effects the bearer's hits run
    // while the item is equipped (Guinsoo's phantom procs).
    impactProcs?: ImpactProc[];
    // The skills the item carries (the inventory's data panel shows
    // them, LoL-tooltip style): declarative display data.
    skills?: Array<{ name: string; description: string }>;
    buyValue?: number;
    sellValue?: number;
    onUse?: (self: Item, target: Character) => boolean;
};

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

    createItem(id: string): Item {
        const entry = this.entries.get(id);
        if (!entry) {
            throw new Error(`Item '${id}' is not registered in the item table.`);
        }
        return new Item({ ...entry });
    }
}
