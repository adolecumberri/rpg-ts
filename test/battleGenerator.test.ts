import { characterGroupGenerator } from '../worldTest/core/generators/characterGenerator';
import { generatedFight, generateBattleGroup } from '../worldTest/core/generators/battleGenerator';
import { registerGeneratedFight, resolveFight } from '../worldTest/core/config/generatedFights';
import { SOLDIER_JOB } from '../worldTest/core/constants/jobs';

describe('character group generator', () => {
    it('generates a whole group with unique ids', () => {
        const group = characterGroupGenerator([
            { id: 'a', level: 2, job: SOLDIER_JOB },
            { id: 'b', level: 3, job: SOLDIER_JOB },
        ]);
        expect(group.map((entry) => entry.id)).toEqual(['a', 'b']);
    });
});

describe('battle generator', () => {
    it('generates the requested enemy count and level offset', () => {
        const group = generateBattleGroup({
            id: 'reprisal_10',
            level: 6,
            levelOffset: -2,
            count: 3,
            namePrefix: 'Thug',
        });
        expect(group).toHaveLength(3);
        expect(group.map((entry) => entry.name)).toEqual(['Thug 1', 'Thug 2', 'Thug 3']);
        expect(group.every((entry) => entry.experience.level === 4)).toBe(true);
    });

    it('clamps the generated level to at least 1', () => {
        const group = generateBattleGroup({ id: 'weak', level: 1, levelOffset: -5, count: 1 });
        expect(group[0].experience.level).toBe(1);
    });

    it('builds a fight definition that generates its enemies lazily', () => {
        const fight = generatedFight({ id: 'generated_1', level: 5, count: 2 });
        expect(fight.enemies()).toHaveLength(2);
        registerGeneratedFight(fight);
        expect(resolveFight('generated_1')?.id).toBe('generated_1');
    });
});
