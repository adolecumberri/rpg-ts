import { EncounterBag, rollTravelEncounter } from '../worldTest/core/missions/transport/encounterBag';

describe('outside-travel encounter roll', () => {
    it('uses the 5% rare / 20% common / 75% nothing bands', () => {
        expect(rollTravelEncounter(() => 0.01)).toBe('rare');
        expect(rollTravelEncounter(() => 0.10)).toBe('common');
        expect(rollTravelEncounter(() => 0.50)).toBe('none');
    });
});

describe('encounter bag', () => {
    it('draws without replacement until empty', () => {
        const bag = new EncounterBag(['a', 'b'], () => 0);
        expect(bag.draw()).toBe('a');
        expect(bag.draw()).toBe('b');
        expect(bag.draw()).toBeUndefined();
        expect(bag.remaining()).toBe(0);
    });

    it('resets to the authored entries', () => {
        const bag = new EncounterBag(['a', 'b'], () => 0);
        bag.draw();
        bag.reset();
        expect(bag.remaining()).toBe(2);
    });
});
