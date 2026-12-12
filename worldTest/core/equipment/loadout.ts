import type { Character, Team } from '../../../src';
import { Item as ItemClass } from '../../../src';
import type { WorldItem } from '../types/items';
import { heldJobOf, syncCharacterPosition } from '../jobs';
import { masteryAllowsWeapon } from '../jobs/progression';
import type {
    AnyEquipmentType,
    EquipmentSlot,
    SlotDefinition,
    WeaponType,
} from '../types/equipment';
import {
    DEFAULT_LOADOUT,
    SLOT_ORDER,
    equipmentTypeMatches,
    isWeaponEquipmentType,
} from '../types/equipment';

/** What a bearer may equip. Unset fields inherit from the held job. */
export type EquipmentPolicy = {
    equipmentTypes?: AnyEquipmentType[];
};

/** A character's loadout: items grouped by standard equipment slot. */
export type CharacterLoadout = {
    items: Partial<Record<EquipmentSlot, WorldItem[]>>;
};

export function emptyLoadout(): CharacterLoadout {
    return { items: {} };
}

export function loadoutOf(character: Character): CharacterLoadout {
    if (!character.loadout) character.loadout = emptyLoadout();
    return character.loadout;
}

export function loadoutSlotsOf(
    character: Character,
): Record<EquipmentSlot, SlotDefinition> {
    return character.loadoutSlots ?? DEFAULT_LOADOUT;
}

export function slotDefinitionFor(
    character: Character,
    slot: EquipmentSlot,
): SlotDefinition {
    return loadoutSlotsOf(character)[slot];
}

export function slotItemsOf(
    character: Character,
    slot: EquipmentSlot,
): WorldItem[] {
    return loadoutOf(character).items[slot] ?? [];
}

export function policyOf(character: Character): EquipmentPolicy {
    const job = heldJobOf(character);
    const own = character.equipmentPolicy ?? {};
    return {
        equipmentTypes: own.equipmentTypes ?? job?.allowedEquipment,
    };
}

export function equippedItemsOf(character: Character): WorldItem[] {
    return SLOT_ORDER.flatMap((slot) => slotItemsOf(character, slot));
}

/** The first slot whose rules accept the item's equipment type. */
export function defaultSlotForItem(
    character: Character,
    item: WorldItem,
): EquipmentSlot | undefined {
    const type = item.definition.equipmentType;
    if (!type) return undefined;
    const slots = loadoutSlotsOf(character);
    return SLOT_ORDER.find((slot) =>
        equipmentTypeMatches(slots[slot].accepts, type),
    );
}

/** The hand-slot cost of an item: hands for hand items, 1 otherwise. */
function itemCost(slot: EquipmentSlot, item: WorldItem): number {
    return slot === 'hand' ? (item.definition.hands ?? 1) : 1;
}

export type EquipOutcome =
    | 'ok'
    | 'not-equippable'
    | 'job-refused'
    | 'capacity-full'
    | 'hands-full'
    | 'no-copies'
    | 'unknown-slot'
    | 'empty-slot';

export type EquipResult = {
    ok: boolean;
    code: EquipOutcome;
    message: string;
    replaced: WorldItem[];
};

export type UnequipResult = {
    ok: boolean;
    code: EquipOutcome;
    message: string;
    removed: WorldItem[];
};

export function equipRefusal(
    character: Character,
    slot: EquipmentSlot,
    item: WorldItem,
): EquipResult {
    const type = item.definition.equipmentType;
    const definition = slotDefinitionFor(character, slot);

    if (!type || !equipmentTypeMatches(definition.accepts, type)) {
        return {
            ok: false,
            code: 'not-equippable',
            message: 'This item does not fit this slot.',
            replaced: [],
        };
    }

    const allowed = policyOf(character).equipmentTypes;
    if (allowed && !equipmentTypeMatches(allowed, type)) {
        const masteryOk =
            isWeaponEquipmentType(type) &&
            masteryAllowsWeapon(character, type as WeaponType);

        if (!masteryOk) {
            return {
                ok: false,
                code: 'job-refused',
                message: 'Your job does not allow you to equip this.',
                replaced: [],
            };
        }
    }

    return { ok: true, code: 'ok', message: '', replaced: [] };
}

/** Equips the item into a standard slot, applying its stat effects. */
export function equipInto(
    character: Character,
    slot: EquipmentSlot,
    item: WorldItem,
    replaceIndex?: number,
): EquipResult {
    const refusal = equipRefusal(character, slot, item);
    if (!refusal.ok) return refusal;

    const loadout = loadoutOf(character);
    const definition = slotDefinitionFor(character, slot);
    const items = loadout.items[slot] ?? [];
    const replaced: WorldItem[] = [];

    const cost = itemCost(slot, item);
    const used = items.reduce((total, entry) => total + itemCost(slot, entry), 0);

    if (cost > definition.capacity) {
        return {
            ok: false,
            code: 'capacity-full',
            message: `${definition.label} cannot hold this item.`,
            replaced: [],
        };
    }

    const holdsFullCapacityItem = items.some((entry) => itemCost(slot, entry) >= definition.capacity);
    const takesWholeSlot = definition.capacity === 1 || cost >= definition.capacity;
    const targetItem =
        replaceIndex !== undefined && replaceIndex >= 0 && replaceIndex < items.length ?
            items[replaceIndex] :
            undefined;

    if (takesWholeSlot || holdsFullCapacityItem) {
        // Single-capacity slots, two-handed weapons, and replacing an equipped
        // two-handed weapon always swap cleanly out of the slot.
        for (const old of items) {
            old.unequip(character);
            replaced.push(old);
        }
        loadout.items[slot] = [item];
    } else if (targetItem && used - itemCost(slot, targetItem) + cost <= definition.capacity) {
        // Explicit hole click (e.g. Hand 1 or Hand 2) replaces that specific item in place.
        targetItem.unequip(character);
        replaced.push(targetItem);
        const next = [...items];
        next[replaceIndex as number] = item;
        loadout.items[slot] = next;
    } else if (used + cost > definition.capacity) {
        return {
            ok: false,
            code: slot === 'hand' ? 'hands-full' : 'capacity-full',
            message: slot === 'hand' ?
                'Both hands are already occupied.' :
                `${definition.label} is full.`,
            replaced: [],
        };
    } else {
        (loadout.items[slot] ??= []).push(item);
    }

    item.equip(character);
    syncCharacterPosition(character);

    return { ok: true, code: 'ok', message: `${item.name} equipped.`, replaced };
}

/** Unequips one item from a slot (first item by default). */
export function unequipSlot(
    character: Character,
    slot: EquipmentSlot,
    index = 0,
): UnequipResult {
    const loadout = loadoutOf(character);
    const items = loadout.items[slot] ?? [];
    const item = items[index];
    if (!item) {
        return {
            ok: false,
            code: 'empty-slot',
            message: 'Nothing equipped in this slot.',
            removed: [],
        };
    }

    item.unequip(character);
    const next = [...items];
    next.splice(index, 1);
    loadout.items[slot] = next;
    syncCharacterPosition(character);
    return { ok: true, code: 'ok', message: `${item.name} unequipped.`, removed: [item] };
}

export function equipFromInventory(
    team: Team,
    character: Character,
    itemId: string,
    slot: EquipmentSlot,
    replaceIndex?: number,
): EquipResult {
    const inventory = team.inventory;
    const bagSlot = inventory.getItemSlotByItemId(itemId);
    if (!bagSlot || bagSlot.quantity <= 0) {
        return {
            ok: false,
            code: 'no-copies',
            message: 'No available copies in the bag.',
            replaced: [],
        };
    }

    const item = new ItemClass(bagSlot.item.definition) as WorldItem;
    const result = equipInto(character, slot, item, replaceIndex);
    if (!result.ok) return result;

    for (const old of result.replaced) {
        inventory.returnAvailable(old.id, 1);
    }
    inventory.consumeAvailable(itemId, 1);
    return result;
}

export function unequipToInventory(
    team: Team,
    character: Character,
    slot: EquipmentSlot,
    index = 0,
): UnequipResult {
    const result = unequipSlot(character, slot, index);
    if (!result.ok) return result;
    for (const item of result.removed) {
        team.inventory.returnAvailable(item.id, 1);
    }
    return result;
}
