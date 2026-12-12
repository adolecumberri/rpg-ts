import type { IconId } from './icons';

// The equipment tab pages (one section per page).
export type EquipmentSection =
    | 'espadas'
    | 'varas'
    | 'arcos'
    | 'cascos'
    | 'ropa'
    | 'escudos'
    | 'accesorios';

// All inventory / shop sections, including consumables & misc ('otros').
export type ItemSection = EquipmentSection | 'otros';

export type EquipmentSlot = 'hand' | 'hat' | 'armor' | 'accessory';

/**
 * The single source for equipment types and their wildcards.
 *
 * Every group has its own `any` entry. Adding a type here updates the
 * union types AND the wildcard matching automatically.
 */
export const EQUIPMENT_TYPES = {
    weapon: {
        any: 'any_weapon',
        sword: 'sword',
        bow: 'bow',
        staff: 'staff',
        knife: 'knife',
    },
    armor: {
        any: 'any_armor',
        chestplate: 'chestplate',
        tunic: 'tunic',
        robe: 'robe',
        leader_armor: 'leader_armor',
    },
    shield: {
        any: 'any_shield',
        shield: 'shield',
        large_shield: 'large_shield',
    },
    hat: {
        any: 'any_hat',
        wizard_hat: 'wizard_hat',
        head_band: 'head_band',
        helmet: 'helmet',
    },
    accessory: {
        any: 'any_accessory',
        accessory: 'accessory',
    },
} as const;

export type EquipmentGroup = keyof typeof EQUIPMENT_TYPES;

type GroupValues<G extends EquipmentGroup> =
    typeof EQUIPMENT_TYPES[G][keyof typeof EQUIPMENT_TYPES[G]];

export type WeaponType = GroupValues<'weapon'>;
export type ArmorType = GroupValues<'armor'>;
export type ShieldType = GroupValues<'shield'>;
export type HatType = GroupValues<'hat'>;
export type AccessoryType = GroupValues<'accessory'>;

export type AnyEquipmentType =
    | 'any'
    | WeaponType
    | ArmorType
    | ShieldType
    | HatType
    | AccessoryType;

const TYPE_GROUPS = Object.values(EQUIPMENT_TYPES) as ReadonlyArray<
    Record<string, AnyEquipmentType>
>;

/** The group a wildcard (`any_weapon`, ...) expands to, if any. */
function groupForWildcard(wildcard: AnyEquipmentType): readonly AnyEquipmentType[] | undefined {
    for (const group of TYPE_GROUPS) {
        if (group.any === wildcard) {
            return Object.values(group).filter((type) => type !== wildcard);
        }
    }
    return undefined;
}

function groupContains(groupName: EquipmentGroup, type: AnyEquipmentType): boolean {
    const group = EQUIPMENT_TYPES[groupName];
    return Object.values(group).includes(type as never);
}

/** Whether an allowed list accepts an item type, including wildcards. */
export function equipmentTypeMatches(
    allowed: readonly AnyEquipmentType[],
    type: AnyEquipmentType,
): boolean {
    if (allowed.indexOf('any') !== -1 || allowed.indexOf(type) !== -1) return true;

    // An allowed wildcard covers every concrete type in its group.
    for (const entry of allowed) {
        const group = groupForWildcard(entry);
        if (group && group.indexOf(type) !== -1) return true;
    }

    // An item wildcard is allowed when the job allows one of its types.
    const itemGroup = groupForWildcard(type);
    if (itemGroup) {
        return allowed.some((entry) => {
            if (itemGroup.indexOf(entry) !== -1) return true;
            const allowedGroup = groupForWildcard(entry);
            return Boolean(allowedGroup &&
                allowedGroup.some((member) => itemGroup.indexOf(member) !== -1));
        });
    }

    return false;
}

/** Weapon equipment types (never armor/shield/accessory). */
export function isWeaponEquipmentType(type: AnyEquipmentType | undefined): boolean {
    return type !== undefined && groupContains('weapon', type);
}

/** Shield equipment types. */
export function isShieldEquipmentType(type: AnyEquipmentType | undefined): boolean {
    return type !== undefined && groupContains('shield', type);
}

/** One standard equipment slot. capacity is a cost budget: hand
 *  items spend their hands, every other item spends 1. */
export type SlotDefinition = {
    kind: EquipmentSlot;
    label: string;
    icon: IconId;
    accepts: AnyEquipmentType[];
    capacity: number;
};

export const DEFAULT_LOADOUT: Record<EquipmentSlot, SlotDefinition> = {
    hand: {
        kind: 'hand',
        label: 'Manos',
        icon: 'espada',
        accepts: [EQUIPMENT_TYPES.weapon.any, EQUIPMENT_TYPES.shield.any],
        capacity: 2,
    },
    hat: {
        kind: 'hat',
        label: 'Cabeza',
        icon: 'casco',
        accepts: [EQUIPMENT_TYPES.hat.any, EQUIPMENT_TYPES.accessory.any],
        capacity: 1,
    },
    armor: {
        kind: 'armor',
        label: 'Armadura',
        icon: 'armadura',
        accepts: [EQUIPMENT_TYPES.armor.any, EQUIPMENT_TYPES.accessory.any],
        capacity: 1,
    },
    accessory: {
        kind: 'accessory',
        label: 'Accesorio',
        icon: 'default',
        accepts: [EQUIPMENT_TYPES.accessory.any],
        capacity: 1,
    },
};

export const EQUIPMENT_SLOT_RULES = DEFAULT_LOADOUT;

export const SLOT_ORDER: EquipmentSlot[] = ['hand', 'hat', 'armor', 'accessory'];

export function slotDefinitionOf(
    slot: EquipmentSlot,
    loadout: Record<EquipmentSlot, SlotDefinition> = DEFAULT_LOADOUT,
): SlotDefinition {
    return loadout[slot];
}
