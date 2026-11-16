import { WorldSession } from '../worldTest/core/session';
import { FIGHTS } from '../worldTest/core/config/fights';
import { buildHybridCombat } from '../worldTest/core/combat/hybridCombat';
import { selectBehaviorAction } from '../worldTest/core/combat/behaviorSelector';
import type { BehaviorProfile } from '../worldTest/core/combat/behaviors';
import { specForSkill } from '../worldTest/core/jobs/progression';

function profileOf(character: { ai?: { id: string; role: string; behaviors?: string[] } }): BehaviorProfile {
    return {
        id: character.ai!.id,
        label: character.ai!.role,
        behaviors: character.ai!.behaviors as never,
    };
}

describe('AI showcase battle', () => {
    it('contains one enemy per authored personality', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const setup = buildHybridCombat(
            session,
            FIGHTS.ai_showcase,
            { party: [session.team.getAll()[0]] },
        );
        expect(setup.enemies.map((enemy) => enemy.ai?.id)).toEqual([
            'brute',
            'hexer',
            'guardian',
            'healer',
        ]);
    });

    it('selects debuff, setup/tank and heal behaviors from the real kits', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const setup = buildHybridCombat(
            session,
            FIGHTS.ai_showcase,
            { party: [session.team.getAll()[0]] },
        );
        const enemies = setup.enemies;
        const player = session.team.getAll()[0];

        const skillsOf = (character: typeof enemies[number]) =>
            session.availableSkillIds(character)
                .map((id) => specForSkill(character, id))
                .filter((spec): spec is NonNullable<typeof spec> => Boolean(spec));
        const actionFor = (index: number) => selectBehaviorAction(
            profileOf(enemies[index]),
            enemies[index],
            enemies,
            [player],
            skillsOf(enemies[index]),
        );

        const hexer = actionFor(1);
        expect(hexer?.kind).toBe('skill');
        expect(hexer?.kind === 'skill' && hexer.behavior).toBe('debuff');
        expect(hexer?.kind === 'skill' && hexer.spec.id).toBe('escorbuto');

        const guardian = actionFor(2);
        expect(guardian?.kind).toBe('skill');
        expect(guardian?.kind === 'skill' && ['tank', 'self_setup']).toContain(
            guardian?.kind === 'skill' ? guardian.behavior : undefined,
        );

        // The healer only heals once someone is hurt.
        enemies[0].stats.hp = 10;
        const healer = actionFor(3);
        expect(healer?.kind).toBe('skill');
        expect(healer?.kind === 'skill' && healer.behavior).toBe('healer');
    });
});
