import type { EquipOutcome, EquipmentSection } from '@core';
import type { IconId } from '../ui/icons/Icon';

export const EQUIPMENT_SECTIONS: readonly EquipmentSection[] = [
    'espadas',
    'varas',
    'arcos',
    'cascos',
    'ropa',
    'escudos',
    'accesorios',
];

export const EQUIPMENT_SECTION_META: Record<EquipmentSection, { label: string; icon: IconId }> = {
    espadas: { label: 'Blades', icon: 'espada' },
    varas: { label: 'Staves', icon: 'vara' },
    arcos: { label: 'Ranged', icon: 'arco' },
    cascos: { label: 'Helms', icon: 'casco' },
    ropa: { label: 'Armor', icon: 'armadura' },
    escudos: { label: 'Shields', icon: 'escudo' },
    accesorios: { label: 'Accessories', icon: 'default' },
};

export const INVENTORY_SECTIONS = [...EQUIPMENT_SECTIONS, 'otros'] as const;
export type InventorySection = typeof INVENTORY_SECTIONS[number];

export const INVENTORY_SECTION_META: Record<InventorySection, { label: string; icon: IconId }> = {
    ...EQUIPMENT_SECTION_META,
    otros: { label: 'Other', icon: 'default' },
};

export const EQUIP_MESSAGES: Record<EquipOutcome, string> = {
    'ok': '',
    'not-equippable': 'This item cannot be equipped.',
    'job-refused': 'Your job does not allow you to equip this.',
    'capacity-full': 'There is no room for this equipment.',
    'hands-full': 'Both hands are already occupied.',
    'no-copies': 'There are no copies available.',
    'unknown-slot': 'Unknown slot.',
    'empty-slot': 'Nothing equipped in this slot.',
};

export function equipMessageOf(code: EquipOutcome): string {
    return EQUIP_MESSAGES[code] ?? '';
}
