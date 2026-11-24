import type { ItemDefinition } from '@rpg';
import type {
    AnyEquipmentType,
    EquipmentSection,
} from './equipment';

/**
 * The world's item contract: the library definition plus the data the
 * game's equipment, combat and inventory systems need.
 */
export type WorldItemDefinition = ItemDefinition;

/** One row of the world item table: the world definition with the
 *  fields every content entry must provide. */
export type ItemTableEntry =
    Omit<WorldItemDefinition, 'id' | 'section' | 'equipmentType'> & {
        id: string;
        section: EquipmentSection;
        equipmentType: AnyEquipmentType;
    };
