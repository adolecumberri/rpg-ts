import type { Character, Team } from '../../../src';
import { Item as ItemClass } from '../../../src';
import type { WorldItem } from '../types/items';
import type { EquipmentSlot } from '../../../src';
import { heldJobOf } from '../jobs';
import { masteryAllowsWeapon } from '../jobs/progression';
import type {
    AnyEquipmentType,
    LoadoutSlot,
    WeaponType,
} from '../types/equipment';

// How many holes every character has.
export const SLOT_COUNT = 5;



// What a bearer may equip. Every field is optional: an unset field
// inherits from the job's policy.
export type EquipmentPolicy = {
    equipmentTypes?: AnyEquipmentType[];
};

/**
 * A slot definition: one of the KINDS a hole may be filled with —
 * its label, icon and the global maximum of that kind the character
 * may wear across all its holes. These are the options of what can be
 * selected into an empty slot, NOT the literal holes of the page.
 */
export type SlotDefinition = {
    kind: LoadoutSlot;
    label: string;
    icon: string;
    max: number;
};

export const SLOT_DEFINITIONS: SlotDefinition[] = [
    { kind: 'weapon', label: 'Arma', icon: 'espada', max: 2 },
    { kind: 'shield', label: 'Escudo', icon: 'escudo', max: 1 },
    { kind: 'helmet', label: 'Casco', icon: 'casco', max: 1 },
    { kind: 'clothes', label: 'Ropa', icon: 'armadura', max: 1 },
    { kind: 'accessory', label: 'Accesorio', icon: 'default', max: 2 },
];

const SLOTS_BY_KIND: Record<LoadoutSlot, SlotDefinition> = SLOT_DEFINITIONS.reduce(
    (acc: Record<LoadoutSlot, SlotDefinition>, definition) => {
        acc[definition.kind] = definition;
        return acc;
    },
    {} as Record<LoadoutSlot, SlotDefinition>,
);

/** The definition of a kind (what a hole may hold). */
export function slotDefinitionOf(kind: LoadoutSlot): SlotDefinition {
    return SLOTS_BY_KIND[kind];
}

/** A character's loadout: its five holes, each with one item or none. */
export type CharacterLoadout = {
    holes: Array<WorldItem | undefined>;
};



export function emptyLoadout(): CharacterLoadout {
    return { holes: [undefined, undefined, undefined, undefined, undefined] };
}

/** The character's loadout, created lazily on first use. */
export function loadoutOf(character: Character): CharacterLoadout {
    if (!character.loadout) {
        character.loadout = emptyLoadout();
    }
    return character.loadout;
}

/** The index of the first empty hole, or -1 when all are full. */
export function firstFreeHole(character: Character): number {
    return loadoutOf(character).holes.findIndex((entry) => entry === undefined);
}

/** The effective policy: the character's own fields win over the job's. */
export function policyOf(character: Character): EquipmentPolicy {
    const job = heldJobOf(character);
    const own = character.equipmentPolicy ?? {};
    return {
        equipmentTypes: own.equipmentTypes ?? job?.allowedEquipment,
    };
}

/**
 * Every equipped item the character carries, legacy manager plus the
 * loadout holes (deduplicated by instance, not by id). Combat reads equipment via this.
 */
export function equippedItemsOf(character: Character): WorldItem[] {
    const items = character.equipment.getEquippedItems() as WorldItem[];
    const loadout = character.loadout;
    if (!loadout) return items;
    const seen = new Set<WorldItem>(items);
    for (const item of loadout.holes) {
        if (item && !seen.has(item)) {
            items.push(item);
            seen.add(item);
        }
    }
    return items;
}



/**
 * The outcome of an equipment operation, machine-readable: the UI
 * translates these codes into its own wording (tests/logs may use the
 * `message` field instead).
 */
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
    // ITEMS the new equipment replaced (return them to the bag).
    replaced: WorldItem[];
};

export type UnequipResult = {
    ok: boolean;
    code: EquipOutcome;
    message: string;
    // ITEMS that left the loadout (return them to the bag).
    removed: WorldItem[];
};

/** Whether the policy allows the item's equipment type. */
export function equipRefusal(character: Character, item: WorldItem): EquipResult {
    const kind = item.definition.loadoutSlot;
    if (!kind) {
        return {
            ok: false,
            code: 'not-equippable',
            message: 'This item cannot be equipped.',
            replaced: [],
        };
    }

    const allowed = policyOf(character).equipmentTypes;
    const type = item.definition.equipmentType;

    if (type && allowed && allowed.indexOf(type) === -1) {
        const masteryOk =
            kind === 'weapon' &&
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

/**
 * Equips the item into the given hole, applying its stat effects.
 * Hand items occupy hands: one-handed items use one, two-handed items
 * use both and unequip whatever occupied the other hand. Non-hand
 * kinds keep their global per-kind caps (helmet, clothes, accessories).
 */
export function equipInto(character: Character, holeIndex: number, item: WorldItem): EquipResult {
    if (holeIndex < 0 || holeIndex >= SLOT_COUNT) {
        return { ok: false, code: 'unknown-slot', message: 'Unknown slot.', replaced: [] };
    }
    const kind = item.definition.loadoutSlot;
    if (!kind) {
        return {
            ok: false,
            code: 'not-equippable',
            message: 'This item cannot be equipped.',
            replaced: [],
        };
    }
    const refusal = equipRefusal(character, item);
    if (!refusal.ok) return refusal;

    const definition = slotDefinitionOf(kind);
    const holes = loadoutOf(character).holes;
    const current = holes[holeIndex];
    const replaced: WorldItem[] = [];

    const isHandItem = (entry: WorldItem | undefined): boolean =>
        entry?.definition.hands !== undefined;
    const handsOf = (entry: WorldItem): number => entry.definition.hands ?? 1;

    // Hands used by every OTHER hole: the item in the target hole is
    // being replaced, so it does not count.
    let usedHands = 0;
    for (let index = 0; index < holes.length; index++) {
        if (index === holeIndex) continue;
        const entry = holes[index];
        if (entry && isHandItem(entry)) usedHands += handsOf(entry);
    }

    const itemHands = isHandItem(item) ? handsOf(item) : 0;

    if (itemHands === 2) {
        // A two-handed item claims both hands: drop whatever occupies
        // the other hand(s), exactly like the old two-handed weapon.
        for (let index = 0; index < holes.length; index++) {
            if (index === holeIndex) continue;
            const entry = holes[index];
            if (entry && isHandItem(entry)) {
                entry.unequip(character);
                holes[index] = undefined;
                replaced.push(entry);
            }
        }
        usedHands = 0;
    } else if (itemHands === 1 && usedHands + 1 > 2) {
        return {
            ok: false,
            code: 'hands-full',
            message: 'Both hands are already occupied.',
            replaced,
        };
    }

    // How many of this KIND are worn in the OTHER holes.
    let worn = 0;
    for (let index = 0; index < holes.length; index++) {
        if (index !== holeIndex && holes[index]?.definition.loadoutSlot === kind) {
            worn += 1;
        }
    }

    // The kind's global cap: single-max kinds replace what is already
    // worn; multi-max kinds refuse once full (accessories, weapons).
    if (worn >= definition.max) {
        if (definition.max > 1) {
            return {
                ok: false,
                code: 'capacity-full',
                message: `${definition.label} is full.`,
                replaced,
            };
        }
        const existing = holes.findIndex((entry, index) =>
            index !== holeIndex && entry?.definition.loadoutSlot === kind);
        if (existing !== -1) {
            const old = holes[existing] as WorldItem;
            old.unequip(character);
            holes[existing] = undefined;
            replaced.push(old);
        }
    }

    if (current) {
        current.unequip(character);
        replaced.push(current);
    }
    holes[holeIndex] = item;
    item.equip(character);
    return { ok: true, code: 'ok', message: `${item.name} equipped.`, replaced };
}

/** Unequips one hole, returning its item. */
export function unequipHole(character: Character, holeIndex: number): UnequipResult {
    const holes = loadoutOf(character).holes;
    const item = holes[holeIndex];
    if (!item) {
        return {
            ok: false,
            code: 'empty-slot',
            message: 'Nothing equipped in this slot.',
            removed: [],
        };
    }
    item.unequip(character);
    holes[holeIndex] = undefined;
    return { ok: true, code: 'ok', message: `${item.name} unequipped.`, removed: [item] };
}

/**
 * Equips one available copy from the shared bag into a hole,
 * returning replaced items to the bag and consuming the copy.
 */
export function equipFromInventory(
    team: Team,
    character: Character,
    itemId: string,
    holeIndex: number,
): EquipResult {
    const inventory = team.inventory;
    const slot = inventory.getItemSlotByItemId(itemId);
    if (!slot || slot.quantity <= 0) {
        return {
            ok: false,
            code: 'no-copies',
            message: 'No available copies in the bag.',
            replaced: [],
        };
    }
    const result = equipInto(character, holeIndex, new ItemClass(slot.item.definition) as WorldItem);
    if (!result.ok) return result;
    for (const old of result.replaced) {
        inventory.returnAvailable(old.id, 1);
    }
    inventory.consumeAvailable(itemId, 1);
    return result;
}

/** Unequips a hole, returning its item to the bag. */
export function unequipToInventory(team: Team, character: Character, holeIndex: number): UnequipResult {
    const result = unequipHole(character, holeIndex);
    if (!result.ok) return result;
    for (const item of result.removed) {
        team.inventory.returnAvailable(item.id, 1);
    }
    return result;
}

/**
 * Moves loadout-compatible legacy equipment into the five-hole
 * loadout and drops it from the legacy manager. ITEMS the loadout
 * cannot hold (the bag, untyped weapons) stay in the legacy manager,
 * where combat still counts them. Used to self-heal saves and worlds
 * made before the loadout existed, so the new UI shows the gear the
 * character always carried.
 */
export function migrateLegacyEquipment(character: Character): void {
    const slots = character.equipment.getAllSlots();
    for (const slot of Object.keys(slots) as EquipmentSlot[]) {
        const item = slots[slot];
        if (!item || !(item as WorldItem).definition.loadoutSlot) continue;
        // The legacy manager and the loadout share one modifier source
        // per item id: unequip first so the loadout equip re-adds it,
        // instead of a later legacy unequip wiping the loadout's stat
        // bonus. A refused item goes back to the legacy manager.
        character.equipment.unequip(slot, character);
        const hole = firstFreeHole(character);
        if (hole === -1) {
            character.equipment.equipOrReplace(item, character);
            continue;
        }
        const result = equipInto(character, hole, item as WorldItem);
        if (!result.ok) {
            character.equipment.equipOrReplace(item, character);
        }
    }
}
