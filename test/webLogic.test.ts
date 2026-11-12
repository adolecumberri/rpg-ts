import { Item } from '../src';
import type { Statistics } from '../src';
import { selectionRulesOf, toggleTarget } from '../worldTest/web/src/ui/targeting';
import { statsOfItems } from '../worldTest/web/src/ui/equipmentStats';

describe('web targeting rules', () => {
    it('classifies count 0, 1 and N', () => {
        expect(selectionRulesOf({ targeting: 'ALLY', count: 0, poolSize: 4 })).toEqual({
            kind: 'prefilled', max: 4,
        });
        expect(selectionRulesOf({ targeting: 'ENEMY', count: 1, poolSize: 4 })).toEqual({
            kind: 'single', max: 1,
        });
        expect(selectionRulesOf({ targeting: 'ENEMY', count: 2, poolSize: 4 })).toEqual({
            kind: 'wide', max: 2,
        });
        expect(selectionRulesOf({ targeting: 'ENEMY', count: 3, poolSize: 4, multiHit: true })).toEqual({
            kind: 'multiHit', max: 3,
        });
    });

    it('toggles single and wide selections without exceeding the cap', () => {
        const single = selectionRulesOf({ targeting: 'ENEMY', count: 1, poolSize: 3 });
        expect(toggleTarget([], 'a', single)).toEqual(['a']);
        expect(toggleTarget(['a'], 'a', single)).toEqual([]);
        expect(toggleTarget(['a'], 'b', single)).toEqual(['a']);

        const wide = selectionRulesOf({ targeting: 'ENEMY', count: 2, poolSize: 3 });
        expect(toggleTarget([], 'a', wide)).toEqual(['a']);
        expect(toggleTarget(['a'], 'b', wide)).toEqual(['a', 'b']);
        expect(toggleTarget(['a', 'b'], 'c', wide)).toEqual(['a', 'b']);
    });

    it('stacks multi-hit selections and resets the cap target', () => {
        const rules = selectionRulesOf({ targeting: 'ENEMY', count: 2, poolSize: 3, multiHit: true });
        expect(toggleTarget([], 'a', rules)).toEqual(['a']);
        expect(toggleTarget(['a'], 'a', rules)).toEqual(['a', 'a']);
        // At the cap, the next tap on the full target clears its hits.
        expect(toggleTarget(['a', 'a'], 'a', rules)).toEqual([]);
    });

    it('keeps prefilled selections locked', () => {
        const rules = selectionRulesOf({ targeting: 'ALL', count: 0, poolSize: 5 });
        expect(toggleTarget(['a', 'b'], 'c', rules)).toEqual(['a', 'b']);
    });
});

describe('web equipment stats', () => {
    function item(id: string, effects: Array<{ stat: keyof Statistics; value: number }>): Item {
        return new Item({
            id,
            name: id,
            category: 'weapon',
            effects: effects.map((effect) => ({
                stat: effect.stat,
                value: effect.value,
                typeOfModification: 'BUFF_FIXED',
            })),
        });
    }

    it('aggregates BUFF_FIXED effects in catalog order', () => {
        const rows = statsOfItems([
            item('sword', [{ stat: 'attack', value: 3 }, { stat: 'defence', value: 1 }]),
            item('ring', [{ stat: 'attack', value: 2 }]),
        ]);
        const byLabel: Record<string, string | undefined> = {};
        for (const row of rows) byLabel[row.label] = row.value;
        expect(byLabel['Atq. físico']).toBe('+5');
        expect(byLabel['Def. física']).toBe('+1');
        expect(rows.some((row) => row.label === 'Rapidez')).toBe(true);
    });
});
