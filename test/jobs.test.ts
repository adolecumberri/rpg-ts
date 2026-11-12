import {
    ARCHER_JOB,
    ADVENTURER_JOB,
    HEALER_JOB,
    SOLDIER_JOB,
    heldJobOf,
    jobOfCharacter,
} from '../worldTest/core/jobs';
import { WorldSession } from '../worldTest/core/session';
import { DEFAULT_ITEM_TABLE } from '../worldTest/core/items';
import { resolveGeneralAttack } from '../worldTest/core/damage/general';
import { Character, Stats } from '../src';

const noCrit = () => 1;

function defender(id: string, stats: Partial<import('../src').Statistics>): Character {
    return new Character({ id, name: id, stats: new Stats(stats) });
}

describe('the jobs', () => {
    it('map the camp recruits and the player to their jobs', () => {
        expect(jobOfCharacter('player')).toBe(SOLDIER_JOB);
        expect(jobOfCharacter('archer_0')).toBe(ARCHER_JOB);
        expect(jobOfCharacter('archer_1')).toBe(ARCHER_JOB);
        expect(jobOfCharacter('healer_0')).toBe(HEALER_JOB);
        expect(jobOfCharacter('arturo')).toBe(HEALER_JOB);
        expect(jobOfCharacter('soldier_0')).toBe(SOLDIER_JOB);
        expect(jobOfCharacter('lord_son')).toBeUndefined();
    });

    it('carries the stat bonuses of each job', () => {
        expect(SOLDIER_JOB.statBonuses).toEqual({ hp: 30, totalHp: 30, attack: 9, defence: 10, magicDefence: 4, speed: 2, taunt: 2 });
        expect(ARCHER_JOB.statBonuses).toEqual({ hp: 26, totalHp: 26, attack: 7, defence: 9, magicDefence: 9, speed: 9, critChance: 10 });
        expect(HEALER_JOB.statBonuses).toEqual({ hp: 18, totalHp: 18, defence: 4, magic: 30, magicDefence: 20, taunt: 1 });
        expect(ADVENTURER_JOB.statBonuses).toEqual({ hp: 10, totalHp: 10, attack: 5, defence: 5, magicDefence: 0, speed: 2 });
    });

    it('enforces the sword/bow/staff triangle', () => {
        expect(SOLDIER_JOB.allowsWeapon('sword')).toBe(true);
        expect(SOLDIER_JOB.allowsWeapon('bow')).toBe(false);
        expect(SOLDIER_JOB.allowsWeapon('staff')).toBe(false);

        expect(ARCHER_JOB.allowsWeapon('bow')).toBe(true);
        expect(ARCHER_JOB.allowsWeapon('sword')).toBe(false);
        expect(ARCHER_JOB.allowsWeapon('staff')).toBe(false);

        expect(HEALER_JOB.allowsWeapon('staff')).toBe(true);
        expect(HEALER_JOB.allowsWeapon('sword')).toBe(false);
        expect(HEALER_JOB.allowsWeapon('bow')).toBe(false);

        // The adventurer wields everything, and untyped gear is always fine.
        expect(ADVENTURER_JOB.allowsWeapon('sword')).toBe(true);
        expect(ADVENTURER_JOB.allowsWeapon('bow')).toBe(true);
        expect(ADVENTURER_JOB.allowsWeapon('staff')).toBe(true);
        expect(ARCHER_JOB.allowsWeapon(undefined)).toBe(true);
    });

    it('the job weapons match the item table types', () => {
        expect(DEFAULT_ITEM_TABLE.get('sword')!.weaponType).toBe('sword');
        expect(DEFAULT_ITEM_TABLE.get('bow')!.weaponType).toBe('bow');
        expect(DEFAULT_ITEM_TABLE.get('staff')!.weaponType).toBe('staff');
    });

    it('recruits learn their job skills on top of the defaults', () => {
        const session = new WorldSession({ random: () => 0.5 });
        expect(session.availableSkillIds(session.roster.character('archer_0')!)).toEqual([
            'foot_shot', 'concentration',
        ]);
        expect(session.availableSkillIds(session.roster.character('arturo')!)).toEqual([
            'perno_magico', 'healing_whispers',
        ]);
        expect(session.availableSkillIds(session.roster.character('soldier_0')!)).toEqual([
            'disarm', 'stand',
        ]);
        // The player enlisted as a soldier and carries the same kit.
        expect(session.availableSkillIds(session.team.getCharacter('player')!)).toEqual([
            'disarm', 'stand',
        ]);
    });

    it('magic is magic power and magical damage passes through magicDefence', () => {
        const session = new WorldSession({ random: () => 0.5 });
        // Arturo: healer job (+5 magic), staff (+1 attack, +5 arcane).
        const arturo = session.roster.character('arturo')!;
        expect(arturo.getStat('attack')).toBeCloseTo(7.68, 2); // 5 (no attack base) + staff 1
        // The magical arcane component carries the magic power: 25 + 5.
        const armored = defender('armored', { defence: 99, magicDefence: 0 });
        expect(resolveGeneralAttack(arturo, armored, noCrit).damage).toBeCloseTo(2.58, 2);

        // The same hit against magicDefence: the magical part is the one reduced.
        const warded = defender('warded', { defence: 0, magicDefence: 50 });
        expect(resolveGeneralAttack(arturo, warded, noCrit).damage).toBeCloseTo(7.68, 2);
    });
});

describe('job assignment', () => {
    it('applies the job bonuses straight to the character stats at creation', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const soldier = session.roster.character('soldier_0')!;
        expect(soldier.stats.attack).toBeCloseTo(17.12, 2); // base + soldier job
        expect(soldier.stats.defence).toBeCloseTo(16.5, 2);
        expect(heldJobOf(soldier)).toBe(SOLDIER_JOB);

        const archer = session.roster.character('archer_0')!;
        expect(archer.stats.attack).toBeCloseTo(15.36, 2);
        expect(archer.getStat('speed')).toBeCloseTo(14.54, 2);

        const healer = session.roster.character('arturo')!;
        expect(healer.getStat('magic')).toBeCloseTo(45.76, 2);
        expect(healer.stats.defence).toBeCloseTo(9.34, 2);
    });

    it('swapping a job removes the old bonuses and adds the new ones', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const soldier = session.roster.character('soldier_0')!;

        const result = session.assignJob('soldier_0', 'archer');
        expect(result.ok).toBe(true);
        // 6 base + 3 job - 3 job + 2 job (the base never rebases).
        expect(soldier.stats.attack).toBeCloseTo(15.12, 2);
        expect(soldier.stats.defence).toBeCloseTo(15.5, 2);
        expect(soldier.getStat('speed')).toBeCloseTo(14.15, 2);
        expect(heldJobOf(soldier)).toBe(ARCHER_JOB);

        // The new job's skill kit follows immediately.
        expect(session.availableSkillIds(soldier)).toEqual(['foot_shot', 'concentration']);

        // Swapping back restores the original numbers.
        session.assignJob('soldier_0', 'soldier');
        expect(soldier.stats.attack).toBeCloseTo(17.12, 2);
        expect(soldier.stats.defence).toBeCloseTo(16.5, 2);
        expect(soldier.getStat('speed')).toBeCloseTo(7.15, 2);
    });

    it('a character joining the team adds its worn items to the shared inventory', () => {
        const session = new WorldSession({ random: () => 0.5 });
        // The soldier's sword is not in the bag before he joins.
        expect(session.team.inventory.getItemSlotByItemId('sword')).toBeUndefined();

        session.setActiveParty(['player', 'soldier_0']);

        const slot = session.team.inventory.getItemSlotByItemId('sword')!;
        expect(slot.quantity).toBe(0); // worn, not in the bag
        expect(slot.totalQuantity).toBe(1);
    });

    it('unequips the weapons the new job cannot wield', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.setActiveParty(['player', 'soldier_0']); // adopts the worn sword

        // The soldier cannot keep the sword as an archer.
        const result = session.assignJob('soldier_0', 'archer');
        expect(result.ok).toBe(true);
        expect(result.message).toContain('Unequipped: Sword');
        expect(session.roster.character('soldier_0')!.equipment.get('weapon')).toBeUndefined();

        // The sword is back in the shared inventory as available (the
        // bag was empty: the returned copy is its only one).
        const slot = session.team.inventory.getItemSlotByItemId('sword');
        expect(slot?.totalQuantity).toBe(1);
        expect(slot?.quantity).toBe(1);

        // Non-weapon slots stay untouched.
        session.team.inventory.addItem(DEFAULT_ITEM_TABLE.createItem('sack'), 1);
        const soldier = session.roster.character('soldier_0')!;
        soldier.equipment.equipOrReplace(DEFAULT_ITEM_TABLE.createItem('sack'), soldier);
        session.assignJob('soldier_0', 'soldier');
        expect(session.roster.character('soldier_0')!.equipment.get('bag')?.id).toBe('sack');
    });

    it('every character can swap to any job, the player included', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const player = session.team.getCharacter('player')!;
        expect(heldJobOf(player)).toBe(SOLDIER_JOB);
        // The recruit reports at level 5: 6 + 4×0.78 (attack gain) + 3.
        expect(player.stats.attack).toBeCloseTo(17.12, 2);
        expect(player.stats.defence).toBeCloseTo(16.5, 2); // 8 + 4×0.624 + 2

        expect(session.assignJob('player', 'archer').ok).toBe(true);
        expect(heldJobOf(player)).toBe(ARCHER_JOB);
        expect(player.stats.attack).toBeCloseTo(15.12, 2); // 12.12 - 3 + 2
        expect(player.getStat('speed')).toBeCloseTo(14.15, 2); // 3.15 + job 2

        // And on to the adventurer, which carries no bonuses.
        expect(session.assignJob('player', 'adventurer').ok).toBe(true);
        expect(player.stats.attack).toBeCloseTo(13.12, 2);
        expect(player.stats.defence).toBeCloseTo(11.5, 2);
        expect(player.getStat('speed')).toBeCloseTo(7.15, 2); // bonus removed
    });

    it('persists the held job and its stats through a save', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.assignJob('soldier_0', 'archer');
        session.assignJob('archer_0', 'healer');
        const saved = session.exportSave();
        const restored = WorldSession.fromSave(saved);

        const swappedSoldier = restored.roster.character('soldier_0')!;
        expect(heldJobOf(swappedSoldier)).toBe(ARCHER_JOB);
        expect(swappedSoldier.stats.attack).toBeCloseTo(15.12, 2); // bonuses persisted
        expect(swappedSoldier.getStat('speed')).toBeCloseTo(14.15, 2);
        expect(restored.availableSkillIds(swappedSoldier)).toEqual(['foot_shot', 'concentration']);

        const swappedArcher = restored.roster.character('archer_0')!;
        expect(heldJobOf(swappedArcher)).toBe(HEALER_JOB);
        // setJob swaps the bonuses only: the archer's own magic stays 0,
        // the healer bonus (+5) applies on top.
        expect(swappedArcher.getStat('magic')).toBeCloseTo(37.3, 2);
        expect(swappedArcher.equipment.get('weapon')).toBeUndefined(); // bow stripped

        // Swapping again after the load keeps the math consistent.
        restored.assignJob('soldier_0', 'soldier');
        expect(swappedSoldier.stats.attack).toBeCloseTo(17.12, 2);
        expect(swappedSoldier.stats.defence).toBeCloseTo(16.5, 2);
        expect(swappedSoldier.getStat('speed')).toBeCloseTo(7.15, 2);
    });

    it('self-heals old saves by adopting the default job and its bonuses', () => {
        const session = new WorldSession({ random: () => 0.5 });
        const saved = session.exportSave();
        // Old saves predate jobs: strip the fields and revert the
        // stats to their pre-job values (as an old save would have).
        for (const entry of [...saved.team, ...(saved.roster ?? [])]) {
            delete entry.jobId;
            delete entry.extraStats;
            if (entry.id === 'soldier_0') {
                entry.attack -= 9;
                entry.defence -= 10;
            }
        }
        const restored = WorldSession.fromSave(saved);

        const soldier = restored.roster.character('soldier_0')!;
        expect(heldJobOf(soldier)).toBe(SOLDIER_JOB);
        // The self-heal applies the default job bonuses exactly once
        // (raw stats: 6 + job 3 attack, 8 + job 2 defence).
        expect(soldier.stats.attack).toBeCloseTo(17.12, 2);
        expect(soldier.stats.defence).toBeCloseTo(16.5, 2);
        expect(soldier.getStat('speed')).toBeCloseTo(7, 2); // speed was not saved back then
    });
});
