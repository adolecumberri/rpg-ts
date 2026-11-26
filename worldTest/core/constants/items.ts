
import { applyStatus, bleedingStatus, phantomStrikeStatus } from '../statuses';
import { assignReactiveSkill, removeReactiveSkill } from '../skills';
import { CATEGORIES } from './categories';
import { LOADOUT_SLOTS } from './loadoutSlots';
import { EQUIPMENT_TYPES } from '../types/equipment';
import { RANGES } from './ranges';
import type { ItemTableEntry } from '../types/items';



export const ITEMS = {



    knife: {
        id: 'knife',
        name: 'Knife',

        equipmentType: EQUIPMENT_TYPES.weapon.knife,
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'espada',
        description: 'A pirate knife. +3 attack, +2 speed. Short reach.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 3 },
            { stat: 'speed', typeOfModification: 'BUFF_FIXED', value: 2 },
        ],
        rangeOf: RANGES.short,
        buyValue: 18,
        sellValue: 9,
    },
    sickle: {
        id: 'sickle',
        name: 'Sickle',

        equipmentType: EQUIPMENT_TYPES.weapon.sword,
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        icon: 'espada',
        description: 'A farmer\'s sickle. +4 attack; hits cause Bleeding.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 4 }],
        rangeOf: RANGES.short,
        onHit: (context) => {
            applyStatus(context.defender, bleedingStatus());
        },
    },

    sword: {
        id: 'sword',
        name: 'Sword',

        equipmentType: EQUIPMENT_TYPES.weapon.sword,
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'espada',
        description: "An Order soldier's blade. +4 attack. Short reach.",
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 4 }],
        rangeOf: RANGES.short,
    },
    bow: {
        id: 'bow',
        name: 'Bow',

        equipmentType: EQUIPMENT_TYPES.weapon.bow,
        ShopCategory: CATEGORIES.weapon,
        section: "arcos",
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 2,
        icon: 'arco',
        description: "An archer's bow. +3 attack. Long reach: every row.",
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 3 }],
        rangeOf: RANGES.all,
    },
    staff: {
        id: 'staff',
        name: 'Mage Staff',
        section: "varas",
        equipmentType: EQUIPMENT_TYPES.weapon.staff,
        ShopCategory: CATEGORIES.weapon,
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'vara',
        description: "A healer's focus. +1 attack and +5 magic. Long reach.",
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 1 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 5 },
        ],
        rangeOf: RANGES.long,
    },

    helmet: {
        id: 'helmet',
        name: 'Helmet',
        ShopCategory: CATEGORIES.armor,
        loadoutSlot: LOADOUT_SLOTS.helmet,
        icon: 'casco',
        description: 'A simple iron cap. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 20,
        sellValue: 10,
        equipmentType: EQUIPMENT_TYPES.hat.helmet,
        section: "cascos",
    },
    shield: {
        id: 'shield',
        name: 'Shield',
        ShopCategory: CATEGORIES.armor,
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'escudo',
        description: 'A wooden round shield. +3 defence. Needs a one-handed weapon.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 3 }],
        buyValue: 25,
        sellValue: 12,
        equipmentType: EQUIPMENT_TYPES.shield.shield,
        section: "escudos",
    },
    spike_shield: {
        id: 'spike_shield',
        name: 'Spike Shield',
        ShopCategory: CATEGORIES.armor,
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'escudo',
        description: 'Answers every [impact]impact hit[/impact] received with a counter-attack of ' +
            '[physical]10 + 20% of your defence[/physical].',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 4 }],
        // The reactive skill travels with the item: equipping attaches
        // the spike shield reaction, unequipping removes it.
        onEquip: (_self, target) => {
            assignReactiveSkill(target, 'spike_shield');
        },
        onUnequip: (_self, target) => {
            removeReactiveSkill(target, 'spike_shield');
        },
        skills: [
            {
                name: 'Spike Shield',
                description: 'Answers every impact hit received with a counter-attack of ' +
                    '10 + 20% of your defence as physical damage.',
            },
        ],
        buyValue: 300,
        sellValue: 150,
        equipmentType: EQUIPMENT_TYPES.shield.shield,
        section: "escudos",
    },
    necklace: {
        id: 'necklace',
        name: 'Necklace',
        ShopCategory: CATEGORIES.equipment,
        loadoutSlot: LOADOUT_SLOTS.accessory,
        icon: 'default',
        description: 'A lucky charm. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 15,
        sellValue: 7,
        equipmentType: EQUIPMENT_TYPES.accessory.accessory,
        section: "accesorios",
    },
    guinsoo_rageblade: {
        id: 'guinsoo_rageblade',
        name: 'Guinsoo Rageblade',
        ShopCategory: CATEGORIES.weapon,
        loadoutSlot: LOADOUT_SLOTS.hand,
        hands: 1,
        icon: 'espada',
        rangeOf: RANGES.short,
        description: 'Every [impact]impact[/impact] adds [physical]6 physical[/physical] and ' +
            '[magical]6 magical[/magical] damage. Every 3rd attack applies the on-hit twice, ' +
            'and every 4th attack readies a [gold]Phantom Strike[/gold]: the next impact ' +
            'applies 2 extra impacts.',
        // The flat per-impact passive.
        impactBonus: { physical: 6, magical: 6 },
        impactProcs: [
            // Phantom Hit: every 3rd attack applies the on-hit twice.
            {
                id: 'guinsoo_phantom_hit',
                moment: 'hit',
                every: 3,
                onTrigger: (ctx) => {
                    ctx.impactHits += 1;
                },
            },
            // Phantom Strike: every 4th attack readies the one-shot
            // status that the next impact consumes for 2 extra impacts.
            {
                id: 'guinsoo_phantom_strike',
                moment: 'hit',
                every: 4,
                onTrigger: (ctx) => {
                    applyStatus(ctx.attacker, phantomStrikeStatus());
                },
            },
        ],
        skills: [
            {
                name: 'Impact',
                description: '+6 physical and +6 magical damage per impact hit.',
            },
            {
                name: 'Phantom Hit',
                description: 'Every 3rd attack applies the on-hit effects twice.',
            },
            {
                name: 'Phantom Strike',
                description: 'Every 4th attack readies a phantom: the next impact applies 2 extra impacts.',
            },
        ],
        buyValue: 1200,
        sellValue: 600,
        section: "espadas",
        equipmentType: EQUIPMENT_TYPES.weapon.sword,
    },
} satisfies Record<string, ItemTableEntry>;

export type ItemId = keyof typeof ITEMS;