import { EncounterBag, TravelEncounterPicker, rollTravelEncounter } from '../worldTest/core/missions/transport/encounterBag';
import { TRAVEL_ENCOUNTER_RATIOS } from '../worldTest/core/config/travelEncounter';
import { WorldSession } from '../worldTest/core/session';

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

describe('daily encounter refresh', () => {
    it('keeps a rare entry unique per day and refreshes it the next day', () => {
        const rolls = [0.01, 0.01, 0.01, 0.01];
        let index = 0;
        const picker = new TravelEncounterPicker(['common'], ['rare'], () => rolls[index++] ?? 0.9);

        expect(picker.pick(1)).toEqual({ rarity: 'rare', entry: 'rare' });
        expect(picker.pick(1).rarity).toBe('none');
        expect(picker.pick(2)).toEqual({ rarity: 'rare', entry: 'rare' });
    });
});

describe('encounter ratios loaded in the game memory', () => {
    it('reads the authored constants and stores them on the session', () => {
        expect(TRAVEL_ENCOUNTER_RATIOS).toEqual({ rare: 0.05, common: 0.20 });
        const session = new WorldSession({ random: () => 0 });
        expect(session.travelEncounterRatios).toBe(TRAVEL_ENCOUNTER_RATIOS);
        expect(session.travel('camp').ok).toBe(true);
        // The authored bag is empty, so an empty rare draw resolves to none.
        expect(session.lastTravelEncounter()).toBe('none');
    });
});
