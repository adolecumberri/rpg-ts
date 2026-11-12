import { Character, Item, Stats, Team } from '../src';
import { equipFromInventory } from '../worldTest/core/equipment/loadout';

function weapon(id: string, attack: number): Item {
    return new Item({
        id,
        name: id,
        category: 'weapon',
        slot: 'weapon',
        loadoutSlot: 'weapon',
        effects: [{ stat: 'attack', typeOfModification: 'BUFF_FIXED', value: attack }],
    });
}

describe('library equipment contracts', () => {
    it('equipOrReplace swaps the slot and applies the new stats', () => {
        const character = new Character({ stats: new Stats({ attack: 10, hp: 30, totalHp: 30 }) });
        const first = weapon('first', 5);
        const second = weapon('second', 8);

        character.equipment.equipOrReplace(first, character);
        expect(character.getStat('attack')).toBe(15);

        character.equipment.equipOrReplace(second, character);
        expect(character.equipment.get('weapon')).toBe(second);
        expect(character.getStat('attack')).toBe(18);
    });

    it('unequip removes the item and its stat effects', () => {
        const character = new Character({ stats: new Stats({ attack: 10, hp: 30, totalHp: 30 }) });
        character.equipment.equipOrReplace(weapon('sword', 5), character);
        character.equipment.unequip('weapon', character);

        expect(character.equipment.get('weapon')).toBeUndefined();
        expect(character.getStat('attack')).toBe(10);
    });

    it('rejects an item without an equipment slot', () => {
        const character = new Character();
        const potion = new Item({ id: 'potion', name: 'Potion', category: 'consumable' });
        expect(() => character.equipment.equipOrReplace(potion, character)).toThrow();
    });

    it('equipFromInventory returns a machine-readable result', () => {
        const character = new Character({ stats: new Stats({ attack: 1, hp: 10, totalHp: 10 }) });
        const team = new Team({ id: 'party', members: [character] });
        team.inventory.addItem(weapon('sword', 3));

        const equipped = equipFromInventory(team, character, 'sword', 0);
        expect(equipped.ok).toBe(true);
        expect(equipped.code).toBe('ok');
        expect(team.inventory.getItemSlotByItemId('sword')?.quantity).toBe(0);

        const again = equipFromInventory(team, character, 'sword', 0);
        expect(again.ok).toBe(false);
        expect(again.code).toBe('no-copies');
    });
});
