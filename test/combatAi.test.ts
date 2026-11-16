import { Character } from '../src';
import type { SkillSpec } from '../worldTest/core/skills';
import {
    BRUTE_AI,
    GUARDIAN_AI,
    HEXER_AI,
    rankSkillsForAi,
} from '../worldTest/core/combat/combatAi';
import { characterGenerator } from '../worldTest/core/generators/characterGenerator';
import { CHARACTER_PRESETS } from '../worldTest/core/constants/characterPresets';

function skill(id: string, tags: SkillSpec['tags']): SkillSpec {
    return {
        id,
        name: id,
        description: id,
        targeting: 'ENEMY',
        tags,
    };
}

describe('combat AI profiles', () => {
    it('a hexer prefers the debuff skill', () => {
        const ranked = rankSkillsForAi(
            HEXER_AI,
            [skill('hit', ['damage']), skill('curse', ['debuff'])],
            [new Character({ id: 'ally' })],
            [new Character({ id: 'enemy' })],
        );
        expect(ranked[0].id).toBe('curse');
    });

    it('a brute prefers damage and execution', () => {
        const ranked = rankSkillsForAi(
            BRUTE_AI,
            [skill('curse', ['debuff']), skill('execute', ['execute', 'damage'])],
            [new Character({ id: 'ally' })],
            [new Character({ id: 'enemy' })],
        );
        expect(ranked[0].id).toBe('execute');
    });

    it('a guardian prefers buffs and tank tools', () => {
        const ranked = rankSkillsForAi(
            GUARDIAN_AI,
            [skill('hit', ['damage']), skill('guard', ['buff', 'tank'])],
            [new Character({ id: 'ally' })],
            [new Character({ id: 'enemy' })],
        );
        expect(ranked[0].id).toBe('guard');
    });
});

describe('AI profile behavior wiring', () => {
    it('exposes ordered behaviors on the baseline profiles', () => {
        expect(BRUTE_AI.behaviors).toEqual(['self_setup', 'damage_physical', 'damage_best']);
        expect(HEXER_AI.behaviors).toEqual(['debuff', 'buff', 'damage_best']);
        expect(GUARDIAN_AI.behaviors).toEqual(['tank', 'self_setup', 'damage_best']);
    });
});

describe('character presets', () => {
    it('builds the hexer mage with its secondary job and AI', () => {
        const character = characterGenerator(CHARACTER_PRESETS.hexer_mage.build);
        expect(character.jobId).toBe('healer');
        expect(character.secondaryJobId).toBe('soldier');
        expect(character.heldJobs).toEqual(['healer', 'soldier']);
        expect(character.ai?.role).toBe('hexer');
    });

    it('builds the guardian with passives and loadout', () => {
        const character = characterGenerator(CHARACTER_PRESETS.guardian.build);
        expect(character.ai?.role).toBe('guardian');
        expect(character.passiveSlots?.[0]).toBe('captain_discipline');
    });
});
