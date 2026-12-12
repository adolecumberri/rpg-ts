
import { applyStatus, bleedingStatus, phantomStrikeStatus } from '../statuses';
import { assignReactiveSkill, removeReactiveSkill } from '../skills';
import { CATEGORIES } from './categories';
import { EQUIPMENT_TYPES } from '../types/equipment';
import { RANGES } from './ranges';
import type { ItemTableEntry } from '../types/items';



export const ITEMS = {



    knife: {
        id: 'knife',
        name: 'Knife',

        equipmentType: EQUIPMENT_TYPES.weapon.knife,
        ShopCategory: CATEGORIES.weapon,
        section: 'espadas',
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
        section: 'espadas',
        hands: 1,
        icon: 'espada',
        description: 'A farmer\'s sickle. +4 attack; hits cause Bleeding.',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 4 }],
        rangeOf: RANGES.short,
        buyValue: 45,
        sellValue: 22,
        onHit: (context) => {
            applyStatus(context.defender, bleedingStatus());
        },
    },

    sword: {
        id: 'sword',
        name: 'Sword',

        equipmentType: EQUIPMENT_TYPES.weapon.sword,
        ShopCategory: CATEGORIES.weapon,
        section: 'espadas',
        hands: 1,
        icon: 'espada',
        description: "An Order soldier's blade. +4 attack. Short reach.",
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 4 }],
        rangeOf: RANGES.short,
        buyValue: 28,
        sellValue: 14,
    },
    bow: {
        id: 'bow',
        name: 'Bow',

        equipmentType: EQUIPMENT_TYPES.weapon.bow,
        ShopCategory: CATEGORIES.weapon,
        section: 'arcos',
        hands: 2,
        icon: 'arco',
        description: "An archer's bow. +3 attack. Long reach: every row.",
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 3 }],
        rangeOf: RANGES.all,
        buyValue: 30,
        sellValue: 15,
    },
    longbow: {
        id: 'longbow',
        name: 'Longbow',

        equipmentType: EQUIPMENT_TYPES.weapon.bow,
        ShopCategory: CATEGORIES.weapon,
        section: 'arcos',
        hands: 2,
        icon: 'arco',
        description: 'A reinforced war bow. +6 attack, +5% crit. Long reach: every row.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 6 },
            { stat: 'critChance', typeOfModification: 'BUFF_FIXED', value: 5 },
        ],
        rangeOf: RANGES.all,
        buyValue: 75,
        sellValue: 37,
    },
    staff: {
        id: 'staff',
        name: 'Mage Staff',
        section: 'varas',
        equipmentType: EQUIPMENT_TYPES.weapon.staff,
        ShopCategory: CATEGORIES.weapon,
        hands: 1,
        icon: 'vara',
        description: "A healer's focus. +1 attack and +5 magic. Long reach.",
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 1 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 5 },
        ],
        rangeOf: RANGES.long,
        buyValue: 32,
        sellValue: 16,
    },
    arcane_staff: {
        id: 'arcane_staff',
        name: 'Arcane Staff',
        section: 'varas',
        equipmentType: EQUIPMENT_TYPES.weapon.staff,
        ShopCategory: CATEGORIES.weapon,
        hands: 1,
        icon: 'vara',
        description: 'A crystal-tipped rod. +2 attack, +9 magic, +3 magic defence. Long reach.',
        effects: [
            { stat: 'attack', typeOfModification: 'BUFF_FIXED', value: 2 },
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 9 },
            { stat: 'magicDefence', typeOfModification: 'BUFF_FIXED', value: 3 },
        ],
        rangeOf: RANGES.long,
        buyValue: 85,
        sellValue: 42,
    },

    helmet: {
        id: 'helmet',
        name: 'Helmet',
        ShopCategory: CATEGORIES.armor,
        icon: 'casco',
        description: 'A simple iron cap. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 20,
        sellValue: 10,
        equipmentType: EQUIPMENT_TYPES.hat.helmet,
        section: "cascos",
    },
    head_band: {
        id: 'head_band',
        name: 'Headband',
        ShopCategory: CATEGORIES.armor,
        icon: 'casco',
        description: 'A sturdy leather band. +1 defence, +2 speed.',
        effects: [
            { stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 },
            { stat: 'speed', typeOfModification: 'BUFF_FIXED', value: 2 },
        ],
        buyValue: 22,
        sellValue: 11,
        equipmentType: EQUIPMENT_TYPES.hat.head_band,
        section: 'cascos',
    },
    wizard_hat: {
        id: 'wizard_hat',
        name: 'Wizard Hat',
        ShopCategory: CATEGORIES.armor,
        icon: 'casco',
        description: 'A pointed cloth hat. +4 magic, +3 magic defence.',
        effects: [
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 4 },
            { stat: 'magicDefence', typeOfModification: 'BUFF_FIXED', value: 3 },
        ],
        buyValue: 35,
        sellValue: 17,
        equipmentType: EQUIPMENT_TYPES.hat.wizard_hat,
        section: 'cascos',
    },
    iron_chestplate: {
        id: 'iron_chestplate',
        name: 'Iron Chestplate',
        ShopCategory: CATEGORIES.armor,
        icon: 'armadura',
        description: 'Heavy Order plate. +5 defence, +10 max HP.',
        effects: [
            { stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 5 },
            { stat: 'totalHp', typeOfModification: 'BUFF_FIXED', value: 10 },
        ],
        buyValue: 65,
        sellValue: 32,
        equipmentType: EQUIPMENT_TYPES.armor.chestplate,
        section: 'ropa',
    },
    leather_armor: {
        id: 'leather_armor',
        name: 'Leather Armor',
        ShopCategory: CATEGORIES.armor,
        icon: 'armadura',
        description: 'Light scout gear. +3 defence, +2 speed.',
        effects: [
            { stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 3 },
            { stat: 'speed', typeOfModification: 'BUFF_FIXED', value: 2 },
        ],
        buyValue: 45,
        sellValue: 22,
        equipmentType: EQUIPMENT_TYPES.armor.leader_armor,
        section: 'ropa',
    },
    mage_robe: {
        id: 'mage_robe',
        name: 'Mage Robe',
        ShopCategory: CATEGORIES.armor,
        icon: 'armadura',
        description: 'Woven mystic cloth. +4 magic, +4 magic defence.',
        effects: [
            { stat: 'magic', typeOfModification: 'BUFF_FIXED', value: 4 },
            { stat: 'magicDefence', typeOfModification: 'BUFF_FIXED', value: 4 },
        ],
        buyValue: 55,
        sellValue: 27,
        equipmentType: EQUIPMENT_TYPES.armor.robe,
        section: 'ropa',
    },
    shield: {
        id: 'shield',
        name: 'Shield',
        ShopCategory: CATEGORIES.armor,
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
        icon: 'default',
        description: 'A lucky charm. +1 defence.',
        effects: [{ stat: 'defence', typeOfModification: 'BUFF_FIXED', value: 1 }],
        buyValue: 15,
        sellValue: 7,
        equipmentType: EQUIPMENT_TYPES.accessory.accessory,
        section: "accesorios",
    },
    swift_ring: {
        id: 'swift_ring',
        name: 'Swift Ring',
        ShopCategory: CATEGORIES.equipment,
        icon: 'default',
        description: 'A feather-etched band. +3 speed, +5% crit.',
        effects: [
            { stat: 'speed', typeOfModification: 'BUFF_FIXED', value: 3 },
            { stat: 'critChance', typeOfModification: 'BUFF_FIXED', value: 5 },
        ],
        buyValue: 40,
        sellValue: 20,
        equipmentType: EQUIPMENT_TYPES.accessory.accessory,
        section: 'accesorios',
    },
    guinsoo_rageblade: {
        id: 'guinsoo_rageblade',
        name: 'Guinsoo Rageblade',
        ShopCategory: CATEGORIES.weapon,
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

    // ------------------------------------------------------------------
    // Consumables (usable via the Objects skill in combat or from inventory)
    // ------------------------------------------------------------------
    potion: {
        id: 'potion',
        name: 'Potion',
        ShopCategory: CATEGORIES.consumable,
        consumable: true,
        section: 'otros',
        icon: 'default',
        combatSummary: '+60 HP',
        description: 'A healing draught. Restores [heal]60 HP[/heal] to one target.',
        buyValue: 20,
        sellValue: 10,
        onUse: (_self, target) => {
            if (target.stats.hp <= 0) return false;
            target.stats.hp = Math.min(target.stats.totalHp, target.stats.hp + 60);
            return true;
        },
    },
    hi_potion: {
        id: 'hi_potion',
        name: 'Hi-Potion',
        ShopCategory: CATEGORIES.consumable,
        consumable: true,
        section: 'otros',
        icon: 'default',
        combatSummary: '+150 HP',
        description: 'A potent tonic. Restores [heal]150 HP[/heal] to one target.',
        buyValue: 55,
        sellValue: 27,
        onUse: (_self, target) => {
            if (target.stats.hp <= 0) return false;
            target.stats.hp = Math.min(target.stats.totalHp, target.stats.hp + 150);
            return true;
        },
    },
    ether: {
        id: 'ether',
        name: 'Ether',
        ShopCategory: CATEGORIES.consumable,
        consumable: true,
        section: 'otros',
        icon: 'default',
        combatSummary: '+25 MP',
        description: 'A distilled arcane vial. Restores [mana]25 MP[/mana] to one target.',
        buyValue: 35,
        sellValue: 17,
        onUse: (_self, target) => {
            if (target.stats.hp <= 0) return false;
            const maxMana = target.stats.totalMana ?? 0;
            target.stats.mana = Math.min(maxMana, (target.stats.mana ?? 0) + 25);
            return true;
        },
    },
    antidote: {
        id: 'antidote',
        name: 'Remedy',
        ShopCategory: CATEGORIES.consumable,
        consumable: true,
        section: 'otros',
        icon: 'default',
        combatSummary: 'Cleanse',
        description: 'Cleanses all negative statuses from one target.',
        buyValue: 25,
        sellValue: 12,
        onUse: (_self, target) => {
            if (target.stats.hp <= 0) return false;
            for (const [id, status] of target.statusManager.statuses) {
                if (status.definition.polarity === 'negative' && !status.definition.persistent) {
                    target.statusManager.removeStatusInstance(id);
                }
            }
            return true;
        },
    },
    fire_flask: {
        id: 'fire_flask',
        name: 'Fire Flask',
        ShopCategory: CATEGORIES.consumable,
        consumable: true,
        section: 'otros',
        icon: 'default',
        combatSummary: '35 Fire',
        description: 'An alchemical bomb. Deals [fire]35 fire damage[/fire] to one target.',
        buyValue: 30,
        sellValue: 15,
        onUse: (_self, target) => {
            if (target.stats.hp <= 0) return false;
            target.stats.hp = Math.max(0, target.stats.hp - 35);
            target.stats.isAlive = target.stats.hp > 0 ? 1 : 0;
            return true;
        },
    },
} satisfies Record<string, ItemTableEntry>;

export type ItemId = keyof typeof ITEMS;