import type { Character, Item, Team } from '../../src';
import type { ItemTable } from './loot/itemTable';
import { applyJobBonuses, heldJobOf, jobById, removeJobBonuses } from './jobs';
import { jobUnlockState } from './jobs/unlock';
import { heldJobsOf, masteryAllowsWeapon } from './jobs/progression';
import { definitionOf } from './skills';
import {
    equipInto,
    equippedItemsOf,
    firstFreeHole,
    policyOf,
    unequipHole,
} from './equipment/loadout';
import type { Result } from './types';
import { JobsId } from './types/jobs';

// ---------------------------------------------------------------------------
// Job state changes: swapping jobs (and everything the swap unequips),
// the second skill slot, the two passive slots and direct weapon grants.
// These rules used to be WorldSession methods; they only need the
// character, the party bag and the job/skill catalogs.
// ---------------------------------------------------------------------------

export type JobServiceDeps = {
    team: () => Team;
    itemTable: ItemTable;
    resolveCharacter: (id: string) => Character | undefined;
    hasFlag: (flag: string) => boolean;
    syncKnownSkills: () => void;
    /** Adds a character's worn items to the shared bag as owned copies. */
    registerWornItems: (character: Character) => void;
};

export class JobService {
    constructor(private readonly deps: JobServiceDeps) { }

    private get team(): Team {
        return this.deps.team();
    }

    /**
     * Swaps the character's job: the old job's stat bonuses are removed,
     * the new job's are applied straight to the stats, and every item
     * the new job cannot wield is unequipped back into the inventory.
     * SKILL_SPECS follow the job automatically (they derive from jobOf).
     */
    assign(characterId: string, jobId: JobsId): Result {
        const character = this.deps.resolveCharacter(characterId);
        const job = jobById(jobId);
        if (!character || !job) {
            return { ok: false, message: 'Unknown character or job.' };
        }

        const previous = heldJobOf(character);
        const jobLabel = `a ${job.title}`;
        if (previous?.id === job.id) {
            return { ok: true, message: `${character.name} is already ${jobLabel}.` };
        }

        if (previous) removeJobBonuses(character, previous);
        character.jobId = job.id;
        applyJobBonuses(character, job);
        character.position = job.position;

        const removed = this.unequipBlockedItems(character);
        const removedNote = removed.length > 0 ? ` Unequipped: ${removed.join(', ')}.` : '';
        // The job change is remembered: the second skill slot may pick any
        // job the character has held, and can never repeat the held one.
        if (!character.heldJobs) character.heldJobs = [];
        if (character.heldJobs.indexOf(job.id) === -1) character.heldJobs.push(job.id);
        if (character.secondaryJobId === job.id) character.secondaryJobId = undefined;
        this.deps.syncKnownSkills();
        return { ok: true, message: `${character.name} is now ${jobLabel}.${removedNote}` };
    }

    /**
     * The player-facing job change: checks the job's unlock requirements
     * (world discovery flag + the viewed character's held-job levels)
     * before applying it. Story effects keep using assign directly, so
     * content can create characters with any job.
     */
    change(characterId: string, jobId: JobsId): Result {
        const character = this.deps.resolveCharacter(characterId);
        const job = jobById(jobId);
        if (!character || !job) {
            return { ok: false, message: 'Unknown character or job.' };
        }
        const state = jobUnlockState(
            character,
            job,
            (flag) => this.deps.hasFlag(flag),
            (id) => jobById(id)?.title ?? id,
        );
        if (!state.visible) {
            return { ok: false, message: `${job.title} is not known yet.` };
        }
        if (!state.ok) {
            return { ok: false, message: state.reason };
        }
        return this.assign(characterId, jobId);
    }

    /**
     * Chooses the job whose ladder feeds the character's SECOND skill
     * slot (null clears it). Only jobs the character has held qualify,
     * and the currently held job never does: its skills are already the
     * first slot's kit.
     */
    setSecondaryJob(characterId: string, jobId: JobsId | null): Result {
        const character = this.deps.resolveCharacter(characterId);
        if (!character) {
            return { ok: false, message: 'Unknown character.' };
        }
        if (jobId === null) {
            character.secondaryJobId = undefined;
            this.deps.syncKnownSkills();
            return { ok: true, message: 'Second skill slot cleared.' };
        }
        const job = jobById(jobId);
        if (!job) {
            return { ok: false, message: 'Unknown job.' };
        }
        if (heldJobOf(character)?.id === jobId) {
            return { ok: false, message: `${job.title} is the held job already.` };
        }
        if (heldJobsOf(character).indexOf(jobId) === -1) {
            return { ok: false, message: `${character.name} has never held ${job.title}.` };
        }
        character.secondaryJobId = jobId;
        this.deps.syncKnownSkills();
        return { ok: true, message: `Second skill slot: ${job.title}.` };
    }

    /**
     * Equips (or clears) one of the two passive slots. Only passive
     * skills are accepted; the same passive cannot sit in both slots.
     * Passive slots are explicit: the skill is on regardless of the job
     * that teaches it.
     */
    setPassiveSlot(characterId: string, slotIndex: number, skillId: string | null): Result {
        const character = this.deps.resolveCharacter(characterId);
        if (!character) {
            return { ok: false, message: 'Unknown character.' };
        }
        if (slotIndex !== 0 && slotIndex !== 1) {
            return { ok: false, message: 'Unknown passive slot.' };
        }
        const slots = [...(character.passiveSlots ?? [])];
        while (slots.length < 2) slots.push(null);
        if (skillId === null) {
            slots[slotIndex] = null;
            character.passiveSlots = slots;
            this.deps.syncKnownSkills();
            return { ok: true, message: `Passive slot ${slotIndex + 1} cleared.` };
        }
        const definition = definitionOf(skillId);
        if (!definition) {
            return { ok: false, message: 'Unknown skill.' };
        }
        if (!definition.passive) {
            return { ok: false, message: `${definition.name} is not a passive skill.` };
        }
        if (slots[1 - slotIndex] === skillId) {
            return { ok: false, message: `${definition.name} is already in the other passive slot.` };
        }
        slots[slotIndex] = skillId;
        character.passiveSlots = slots;
        this.deps.syncKnownSkills();
        return { ok: true, message: `${definition.name} equipped in passive slot ${slotIndex + 1}.` };
    }

    /**
     * Hands a character an item directly (the branch's class weapon):
     * the instance is created from the catalog and equipped into the
     * loadout, exactly like the character generator does. Idempotent: a
     * character already carrying the item keeps theirs. The granted
     * item joins the shared inventory as an owned (equipped) copy, so
     * it shows in the player's bag.
     */
    grantWeapon(characterId: string, itemId: string): void {
        const character = this.deps.resolveCharacter(characterId);
        if (!character) return;
        for (const item of equippedItemsOf(character)) {
            if (item.id === itemId) return;
        }
        if (!this.deps.itemTable.has(itemId)) return;
        const item: Item = this.deps.itemTable.createItem(itemId);
        const result = equipInto(character, firstFreeHole(character), item);
        if (!result.ok && item.definition.slot) {
            character.equipment.equipOrReplace(item, character);
        }
        // What the equipping replaced (a two-handed bow drops the
        // shield) returns to the shared bag — it must never vanish.
        for (const replacedItem of result.replaced) {
            this.team.inventory.returnAvailable(replacedItem.id, 1);
        }
        this.deps.registerWornItems(character);
        // The class weapon decides the formation row: bows stand in the
        // back, staffs in the center, swords up front.
        character.position = heldJobOf(character)?.position ?? 'front';
    }

    /** Unequips gear the new job cannot carry; returns the item names. */
    private unequipBlockedItems(character: Character): string[] {
        const removed: string[] = [];
        const allowed = policyOf(character).EquipmentType;
        for (const item of equippedItemsOf(character)) {
            const kind = item.definition.loadoutSlot;
            const type = item.definition.loadoutSlot === 'weapon' ? item.definition.itemType : undefined;
            const weaponBlocked =
                (kind === 'weapon' || (kind === undefined && item.definition.slot === 'weapon')) &&
                Boolean(type && allowed && allowed.indexOf(type) === -1) &&
                !(type && masteryAllowsWeapon(character, type));
            const shieldBlocked = kind === 'shield' && (
                !allowed ||
                (allowed.indexOf('shield') === -1 && allowed.indexOf('large_shield') === -1)
            );
            if (!weaponBlocked && !shieldBlocked) continue;
            const loadout = character.loadout;
            const holeIndex = loadout ?
                loadout.holes.findIndex((entry) => entry?.id === item.id) :
                -1;
            if (holeIndex !== -1) {
                const result = unequipHole(character, holeIndex);
                if (result.ok) {
                    for (const removedItem of result.removed) {
                        this.team.inventory.returnAvailable(removedItem.id, 1);
                    }
                    removed.push(item.name);
                }
            } else {
                const legacyWeapon = character.equipment.get('weapon');
                if (legacyWeapon && legacyWeapon.id === item.id) {
                    character.equipment.unequip('weapon', character);
                    this.team.inventory.returnAvailable(legacyWeapon.id, 1);
                    removed.push(item.name);
                }
            }
        }
        return removed;
    }
}
