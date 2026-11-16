import type { SkillSpec } from '../worldTest/core/skills';
import { inferSkillTags } from '../worldTest/core/combat/combatAi';
import { BEHAVIORS, BEHAVIOR_PROFILES } from '../worldTest/core/combat/behaviors';
import { SKILL_SPECS } from '../worldTest/core/skills';
import type { SkillSpec as CatalogSkill } from '../worldTest/core/skills';

function spec(partial: Partial<SkillSpec>): SkillSpec {
    return {
        id: 's',
        name: 's',
        description: 's',
        targeting: 'ENEMY',
        ...partial,
    };
}

describe('skill tags for support skills', () => {
    it('classifies magic shield as barrier/support/tank', () => {
        const tags = inferSkillTags(spec({ barrier: 20 }));
        expect(tags).toEqual(expect.arrayContaining(['barrier', 'support', 'tank']));
    });

    it('classifies cover as cover/support/tank', () => {
        const tags = inferSkillTags(spec({ cover: { percent: 50 } }));
        expect(tags).toEqual(expect.arrayContaining(['cover', 'support', 'tank']));
    });
});

describe('behavior catalog and profiles', () => {
    it('defined the atomic behaviors', () => {
        expect(Object.keys(BEHAVIORS)).toEqual(expect.arrayContaining([
            'tank', 'self_setup', 'buff', 'debuff', 'healer',
            'damage_physical', 'damage_magical', 'damage_best',
        ]));
        expect(BEHAVIORS.healer.skillTags).toEqual(expect.arrayContaining(['heal', 'regen', 'barrier']));
    });

    it('every profile ends with a damage fallback', () => {
        for (const profile of Object.values(BEHAVIOR_PROFILES)) {
            expect(profile.behaviors[profile.behaviors.length - 1]).toBe('damage_best');
        }
    });

    it('the paladin profile protects and shields before healing', () => {
        expect(BEHAVIOR_PROFILES.paladin_support.behaviors.slice(0, 4))
            .toEqual(['protect', 'shield', 'healer', 'buff']);
    });
});

describe('authored skill tags', () => {
    it('tags the real damage, heal and support skills', () => {
        expect((SKILL_SPECS.perno_magico as CatalogSkill).tags).toEqual(expect.arrayContaining(['damage_magical']));
        expect((SKILL_SPECS.healing_whispers as CatalogSkill).tags).toEqual(expect.arrayContaining(['heal', 'support']));
        expect((SKILL_SPECS.cover as CatalogSkill).tags).toEqual(expect.arrayContaining(['cover', 'support', 'tank']));
        expect((SKILL_SPECS.escorbuto as CatalogSkill).tags).toEqual(expect.arrayContaining(['debuff', 'control']));
    });

    it('propagates tags to enhanced rank specs', () => {
        expect((SKILL_SPECS.perno_magico_2 as CatalogSkill).tags).toEqual(expect.arrayContaining(['damage_magical']));
        expect((SKILL_SPECS.cover as CatalogSkill).tags).toEqual(expect.arrayContaining(['support']));
    });
});
