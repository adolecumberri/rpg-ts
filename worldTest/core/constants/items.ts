import type { ItemTableEntry } from '../loot/itemTable';
import { applyStatus, bleedingStatus, phantomStrikeStatus } from '../statuses';
import { assignReactiveSkill, removeReactiveSkill } from '../skills';
import { CATEGORIES } from './categories';
import { EQUIPMENT_SLOTS } from './equipmentSlots';
import { LOADOUT_SLOTS } from './loadoutSlots';
import { RANGES } from './ranges';
import { ItemDefinition } from '@rpg';
import { EquipmentSection } from '@core';


export const ITEMS = {

    farmer_outfit: {
        id: 'farmer_outfit',
        name: 'Farmer Outfit',
        ShopCategory: CATEGORIES.armor,
        section: "ropa",
        loadoutSlot: LOADOUT_SLOTS.clothes,
        itemType: 'any_armor',
        icon: 'armadura',
        description: 'Simple clothes that keep the sun off.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 10,
        sellValue: 5,
    },


    stick: {
        id: 'stick',
        name: 'Stick',
        ShopCategory: CATEGORIES.weapon,
        section: "espadas",
        itemType: 'any_weapon',
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        slot: EQUIPMENT_SLOTS.weapon,
        icon: 'espada',
        description: 'A plain stick. +1 attack.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 1 }],
        rangeOf: RANGES.short,
    },

    wood: {
        id: 'wood',
        name: 'Wood',
        itemType: 'any',
        ShopCategory: CATEGORIES.utility,
        section: "accesorios",
        icon: 'madera',
        description: 'Gathered wood.',
    },

    hay: {
        id: 'hay',
        name: 'Hay',

        itemType: 'any',
        ShopCategory: CATEGORIES.utility,
        section: "accesorios",
        icon: 'heno',
        description: 'Gathered hay.',
    },

    sack: {
        id: 'sack',
        name: 'Sack',

        itemType: 'any',
        ShopCategory: CATEGORIES.equipment,
        section: "accesorios",
        slot: EQUIPMENT_SLOTS.bag,
        icon: 'bolsa',
        description: 'A simple bag. +5 inventory slots.',
        bagSlots: 5,
    },

    knife: {
        id: 'knife',
        name: 'Knife',

        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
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

        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        slot: EQUIPMENT_SLOTS.weapon,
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

        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        section: "accesorios",
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'espada',
        description: "An Order soldier's blade. +4 attack. Short reach.",
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 4 }],
        rangeOf: RANGES.short,
    },
    bow: {
        id: 'bow',
        name: 'Bow',

        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        section: "arcos",
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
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
        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'vara',
        description: "A healer's focus. +1 attack and +5 magic. Long reach.",
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 1 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 5 },
        ],
        rangeOf: RANGES.long,
    },
    // The roguelite reward arms (dev flow): each family scales in three
    // tiers so a run can hand out a better blade every wave.
    rogue_sword_1: {
        id: 'rogue_sword_1',
        section: "espadas",
        itemType: 'any',
        name: "Recruit's Sword",
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'espada',
        description: 'A plain drill blade. +2 attack.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 2 }],
        rangeOf: RANGES.short,
    },
    rogue_sword_2: {
        id: 'rogue_sword_2',
        name: 'Iron Sword',
        section: "espadas",
        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'espada',
        description: 'A heavier edge. +5 attack.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 5 }],
        rangeOf: RANGES.short,
    },
    rogue_sword_3: {
        id: 'rogue_sword_3',
        name: "Knight's Blade",
        section: "espadas",
        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'espada',
        description: 'A tower-forged longsword. +9 attack.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 9 }],
        rangeOf: RANGES.short,
    },
    rogue_bow_1: {
        id: 'rogue_bow_1',
        name: "Recruit's Bow",
        section: "arcos",
        itemType: 'any',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 2,
        icon: 'arco',
        description: 'A light training bow. +2 attack. Long reach.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 2 }],
        rangeOf: RANGES.all,
    },
    rogue_bow_2: {
        id: 'rogue_bow_2',
        name: 'Yew Bow',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 2,
        icon: 'arco',
        description: 'A seasoned yew bow. +5 attack. Long reach.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 5 }],
        rangeOf: RANGES.all,
        itemType: 'any',
        section: "arcos",
    },
    rogue_bow_3: {
        id: 'rogue_bow_3',
        name: 'Longbow of the Order',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 2,
        icon: 'arco',
        description: 'The captain\'s longbow. +9 attack. Long reach.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 9 }],
        rangeOf: RANGES.all,
        itemType: 'any',
        section: "arcos",
    },
    rogue_staff_1: {
        id: 'rogue_staff_1',
        name: 'Apprentice Staff',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'vara',
        description: 'A plain focus. +1 attack and +3 magic.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 1 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 3 },
        ],
        rangeOf: RANGES.long,
        itemType: 'any',
        section: "varas",
    },
    rogue_staff_2: {
        id: 'rogue_staff_2',
        name: 'Oak Staff',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'vara',
        description: 'A healer\'s oak focus. +2 attack and +7 magic.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 2 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 7 },
        ],
        rangeOf: RANGES.long,
        itemType: 'any',
        section: "varas",
    },
    rogue_staff_3: {
        id: 'rogue_staff_3',
        name: 'Runed Staff',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
        hands: 1,
        icon: 'vara',
        description: 'A staff carved with old wards. +3 attack and +12 magic.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 3 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 12 },
        ],
        rangeOf: RANGES.long,
        itemType: 'any',
        section: "varas",
    },
    helmet: {
        id: 'helmet',
        name: 'Helmet',
        ShopCategory: CATEGORIES.armor,
        slot: EQUIPMENT_SLOTS.armor,
        loadoutSlot: LOADOUT_SLOTS.helmet,
        icon: 'casco',
        description: 'A simple iron cap. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 20,
        sellValue: 10,
        itemType: 'any_armor',
        section: "cascos",
    },
    shield: {
        id: 'shield',
        name: 'Shield',
        ShopCategory: CATEGORIES.armor,
        slot: EQUIPMENT_SLOTS.armor,
        loadoutSlot: LOADOUT_SLOTS.shield,
        hands: 1,
        icon: 'escudo',
        description: 'A wooden round shield. +3 defence. Needs a one-handed weapon.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 3 }],
        buyValue: 25,
        sellValue: 12,
        itemType: 'any_armor',
        section: "escudos",
    },
    spike_shield: {
        id: 'spike_shield',
        name: 'Spike Shield',
        ShopCategory: CATEGORIES.armor,
        slot: EQUIPMENT_SLOTS.armor,
        loadoutSlot: LOADOUT_SLOTS.shield,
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
        itemType: 'any_armor',
        section: "escudos",
    },
    necklace: {
        id: 'necklace',
        name: 'Necklace',
        ShopCategory: CATEGORIES.equipment,
        slot: EQUIPMENT_SLOTS.accessory,
        loadoutSlot: LOADOUT_SLOTS.accessory,
        icon: 'default',
        description: 'A lucky charm. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 15,
        sellValue: 7,
        itemType: 'any_armor',
        section: "accesorios",
    },
    guinsoo_rageblade: {
        id: 'guinsoo_rageblade',
        name: 'Guinsoo Rageblade',
        ShopCategory: CATEGORIES.weapon,
        slot: EQUIPMENT_SLOTS.weapon,
        loadoutSlot: LOADOUT_SLOTS.weapon,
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
        itemType: 'any',
    },
} satisfies Record<string, ItemDefinition>;

export type ItemId = keyof typeof ITEMS;