import type { Item, ItemDefinition } from '@rpg';
import type { CategoryId } from '../constants/categories';
import type {
    AnyEquipmentType,
    EquipmentSection,
    LoadoutSlot,
} from './equipment';
import type { DamageComponent } from '@core/damage/composer';
import type { ItemAttackContext, ItemHitContext } from '@core/damage/general';
import type { ImpactProc } from '@core/damage/impact';
import type { RangeOf } from '@core/combat';

/**
 * The world's item contract: the library definition plus the data the
 * game's equipment, combat and inventory systems need.
 */
export type WorldItemDefinition = ItemDefinition & {
    id: string;
    section: EquipmentSection;
    equipmentType: AnyEquipmentType;
    loadoutSlot?: LoadoutSlot;
    hands?: 1 | 2;
    icon?: string;
    bagSlots?: number;
    skills?: Array<{ name: string; description: string }>;
    ShopCategory?: CategoryId;

    onAttack?: (context: ItemAttackContext) => DamageComponent[];
    onHit?: (context: ItemHitContext) => void;
    rangeOf?: RangeOf;
    impactBonus?: { physical?: number; magical?: number };
    impactProcs?: ImpactProc[];
};

export type WorldItem = Item<WorldItemDefinition>;

/** One row of the world item table: the world definition with the
 *  fields every content entry must provide. */
export type ItemTableEntry =
    Omit<WorldItemDefinition, 'id' | 'section' | 'equipmentType'> & {
        id: string;
        section: EquipmentSection;
        equipmentType: AnyEquipmentType;
    };
