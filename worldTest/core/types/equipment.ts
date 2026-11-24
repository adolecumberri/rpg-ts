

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
// que puesto usan al equiparse (loadoutSlot) en un character
export type LoadoutSlot = 'weapon' | 'shield' | 'helmet' | 'clothes' | 'accessory';


export type WeaponType = 'sword' | 'bow' | 'staff' | 'knife' | 'any_weapon';
export type ArmorType = 'chestplate' | 'tunic' | 'robe' | "leader_armor" | "any_armor";
export type HatType = 'wizard_hat' | 'head_band' | 'helmet' | 'any_hat';
export type ShieldType = 'shield' | 'large_shield' | 'any_shield';
export type AccessoryType = 'accessory' | 'any_accessory';
export type AnyEquipmentType =
    | WeaponType
    | ArmorType
    | ShieldType
    | HatType
    | AccessoryType
    | 'any';