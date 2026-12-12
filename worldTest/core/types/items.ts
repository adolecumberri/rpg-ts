import type { Item, ItemDefinition } from '@rpg';
import type { IconId } from './icons';
import { CATEGORIES } from '../constants/categories';
import type { CategoryId } from '../constants/categories';
import type {
    AnyEquipmentType,
    ItemSection,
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
    section: ItemSection;
    equipmentType?: AnyEquipmentType;
    consumable?: boolean;
    combatSummary?: string;
    hands?: 1 | 2;
    icon?: IconId;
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
    Omit<WorldItemDefinition, 'id' | 'section'> & {
        id: string;
        section: ItemSection;
    };

/** Whether an item is a usable consumable (usable via the Objects skill in combat). */
export function isConsumableItem(item: WorldItem): boolean {
    const def = item.definition;
    return Boolean(def.consumable || def.ShopCategory === CATEGORIES.consumable) &&
        typeof def.onUse === 'function';
}
