import { Character, Stats } from '../src';
import '../worldTest/core/config/damage';
import {
    applyDamage,
    applyHeal,
    barrierOf,
    grantBarrier,
    tickBarrier,
} from '../src';

function fighter(hp = 100, attack = 10): Character {
    return new Character({ stats: new Stats({ hp, totalHp: hp, attack, defence: 0 }) });
}

describe('combat vitals', () => {
    it('absorbs with the barrier before writing hp', () => {
        const target = fighter();
        grantBarrier(target, 10);
        const record = applyDamage(target, {
            components: [{ amount: 15, kind: 'physical' }],
        });

        expect(record.barrierAbsorbed).toBe(10);
        expect(record.hpDamage).toBe(5);
        expect(target.stats.hp).toBe(95);
        expect(barrierOf(target)).toBe(0);
    });

    it('expires the barrier after its two turns', () => {
        const target = fighter();
        grantBarrier(target, 20);
        expect(tickBarrier(target)).toBe(false);
        expect(tickBarrier(target)).toBe(true);
        expect(barrierOf(target)).toBe(0);
    });

    it('clamps healing reduction at 100 percent', () => {
        const target = fighter(50);
        target.stats.healingReductionPercent = 150;
        const record = applyHeal(target, 20);
        expect(record.applied).toBe(0);
        expect(target.stats.hp).toBe(50);
    });

    it('caps healing at missing hp without resurrecting', () => {
        const target = new Character({ stats: new Stats({ hp: 90, totalHp: 100 }) });
        expect(applyHeal(target, 50).applied).toBe(10);
        target.stats.hp = 0;
        target.stats.isAlive = 0;
        expect(applyHeal(target, 50).applied).toBe(0);
    });

    it('derives lifesteal from on-hit physical components', () => {
        const attacker = fighter();
        attacker.stats.lifestealPercent = 50;
        const target = fighter();
        const record = applyDamage(target, {
            attacker,
            components: [{ amount: 20, kind: 'physical', onHit: true }],
        });

        expect(record.lifestealRequested).toBe(10);
        expect(attacker.stats.hp).toBeGreaterThan(0);
    });

    it('caps overkill lifesteal at max hp', () => {
        const attacker = fighter();
        attacker.stats.lifestealPercent = 100;
        attacker.stats.hp = 1;
        const target = fighter(5);
        const record = applyDamage(target, {
            attacker,
            components: [{ amount: 100, kind: 'physical', onHit: true }],
        });

        // Overkill feeds lifesteal, capped at max hp.
        expect(record.lethal).toBe(true);
        expect(attacker.stats.hp).toBe(100);
    });
});
