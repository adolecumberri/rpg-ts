// The equipment tab pages (one section per page).
export type EquipmentSection =
    | 'espadas'
    | 'varas'
    | 'arcos'
    | 'cascos'
    | 'ropa'
    | 'escudos'
    | 'accesorios';

// The kind an item belongs to (its definition declares loadoutSlot).
export type LoadoutSlot = 'hand' | 'helmet' | 'clothes' | 'accessory';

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
