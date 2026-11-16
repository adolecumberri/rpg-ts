import { Character, Stats } from '../src';
import type { SkillSpec } from '../worldTest/core/skills';
import { BEHAVIOR_PROFILES } from '../worldTest/core/combat/behaviors';
import { selectBehaviorAction } from '../worldTest/core/combat/behaviorSelector';

function character(id: string, hp = 100, attack = 10, magic = 5): Character {
    return new Character({
        id,
        stats: new Stats({ hp, totalHp: 100, attack, magic }),
    });
}

function skill(id: string, partial: Partial<SkillSpec>): SkillSpec {
    return { id, name: id, description: id, targeting: 'ENEMY', ...partial };
}

describe('behavior selector', () => {
    it('falls back to the lowest-HP enemy attack', () => {
        const actor = character('actor');
        const low = character('low', 20);
        const high = character('high', 80);
        const action = selectBehaviorAction(
            BEHAVIOR_PROFILES.apc,
            actor,
            [actor],
            [high, low],
            [],
        );
        expect(action).toEqual({ kind: 'attack', targetId: 'low' });
    });

    it('prefers the highest damage skill for damage_best', () => {
        const actor = character('actor');
        const enemy = character('enemy');
        const weak = skill('weak', { damage: [{ element: 'physical', amount: 5, label: 'x' }] });
        const strong = skill('strong', { damage: [{ element: 'physical', amount: 20, label: 'x' }] });
        const action = selectBehaviorAction(
            { id: 'test', label: 'test', behaviors: ['damage_best'] },
            actor,
            [actor],
            [enemy],
            [weak, strong],
        );
        expect(action?.kind).toBe('skill');
        expect(action?.kind === 'skill' && action.spec.id).toBe('strong');
        expect(action?.kind === 'skill' && action.targetIds).toEqual(['enemy']);
    });

    it('a healer picks the hurt ally', () => {
        const actor = character('actor');
        const hurt = character('hurt', 30);
        const full = character('full', 100);
        const heal = skill('heal', { targeting: 'ALLY', heal: 25, tags: ['heal'] });
        const action = selectBehaviorAction(
            BEHAVIOR_PROFILES.healer_support,
            actor,
            [full, hurt],
            [character('enemy')],
            [heal],
        );
        expect(action?.kind === 'skill');
        expect(action?.kind === 'skill' && action.spec.id).toBe('heal');
        expect(action?.kind === 'skill' && action.targetIds).toEqual(['hurt']);
    });

    it('a debuffer targets an enemy without a debuff', () => {
        const actor = character('actor');
        const enemy = character('enemy');
        const curse = skill('curse', { tags: ['debuff'], statusOnTargets: { polarity: 'negative' } as never });
        const action = selectBehaviorAction(
            BEHAVIOR_PROFILES.controller,
            actor,
            [actor],
            [enemy],
            [curse],
        );
        expect(action?.kind).toBe('skill');
        expect(action?.kind === 'skill' && action.spec.id).toBe('curse');
        expect(action?.kind === 'skill' && action.targetIds).toEqual(['enemy']);
    });

    it('skips a behavior whose situation does not hold', () => {
        const actor = character('actor');
        const full = character('full', 100);
        const heal = skill('heal', { targeting: 'ALLY', heal: 25, tags: ['heal'] });
        const hit = skill('hit', { tags: ['damage'], damage: [{ element: 'physical', amount: 5, label: 'x' }] });
        const action = selectBehaviorAction(
            BEHAVIOR_PROFILES.healer_support,
            actor,
            [full],
            [character('enemy')],
            [heal, hit],
        );
        expect(action?.kind === 'skill' && action.spec.id).toBe('hit');
    });
});
