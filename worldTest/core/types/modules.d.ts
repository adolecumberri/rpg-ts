import { RangeOf } from '../combat';
import { DamageComponent, ItemAttackContext, ItemHitContext, ReactionHandler } from '../damage';

import { ItemDefinition, Character, StatusDefinition } from '@rpg';
import { ImpactProc } from '../damage/impact';
import { CharacterLoadout, EquipmentPolicy, EquipmentSection, LoadoutSlot } from '../equipment/loadout';
import { GrowthProfile } from '../config';
import { JobProgressState } from '../jobs';
import { JobsId } from './jobs';
import { AnyEquipmentType } from './weapons';
import { CATEGORIES, ItemId } from '@core';

declare module '@rpg' {
    interface ItemDefinition {

        // worldTest extension: hook run by the general attack resolver
        // every time the bearer attacks. It may inspect the attacker's
        // and the defender's stats and return the (possibly modified)
        // damage component list.
        onAttack?: (context: ItemAttackContext) => DamageComponent[];
        // worldTest extension: hook run by the general attack resolver
        // after a hit lands with damage > 0. Perfect blocks/parries set
        // the damage to 0 and skip it entirely, so effects like Bleeding
        // only apply on real hits.
        onHit?: (context: ItemHitContext) => void;
        // The attack reach the weapon grants its bearer (overrides the
        // character's own rangeOf).
        rangeOf?: RangeOf;
        itemType: AnyEquipmentType;
        // Bags add inventory slots to the party capacity.
        bagSlots?: number;
        // Impact pipeline: damage added once per impact hit the bearer's
        // attacks apply (Guinsoo: +6 physical / +6 magical).
        impactBonus?: { physical?: number; magical?: number };
        // Impact pipeline: counter-driven effects the bearer's hits run
        // while the item is equipped (Guinsoo's phantom procs).
        impactProcs?: ImpactProc[];
        // The skills the item carries (the inventory's data panel shows
        // them, LoL-tooltip style): declarative display data.
        skills?: Array<{ name: string; description: string }>;
        loadoutSlot?: LoadoutSlot;
        // How many hands the item occupies: 1 = one-handed, 2 = two-handed.
        hands?: 1 | 2;
        // The icon dictionary id the item renders with (web assets/icons).
        icon?: string;


        // TODO: check duplicated values
        section: EquipmentSection; //PURE UI.
        ShopCategory: typeof CATEGORIES[keyof typeof CATEGORIES]; //PURE UI.
    }

    interface Character {
        // worldTest extension: reactive pieces that fire when the
        // character is attacked (Parry, Spike Shield...). Attached by
        // the systems that own them; the damage resolver only invokes.
        reactions?: ReactionHandler[];
        // worldTest extension: the species preset a generated character
        // was built from (set by the character generator). Content and
        // dev tools use it to reference the generic characters.
        speciesId?: string;
        // Elemental multipliers for this character (2 = weak, 0.5 =
        // resistant), stamped from the creature definition at generation.
        affinities?: Partial<Record<string, number>>;
        // worldTest extension: the Job the character currently holds
        // (its stat bonuses and skill kit). Undefined = the default job
        // derived from the character id.
        jobId?: JobsId;
        // worldTest extension: the growth ratios the character levels
        // with (set by the character generator; falls back to the held
        // job's ratios).
        growthProfile?: GrowthProfile;
        // worldTest extension: explicit per-character skill ids (set by
        // the character generator's `skills` config; wins over the held
        // job's kit).
        skillIds?: string[];
        // worldTest extension: the profile picture override stamped at
        // creation. Special characters keep their own portrait and
        // battle sprite forever; everyone else follows the held job's.
        portraitId?: string;
        // Astra: while true, the character refuses every negative
        // status (the Astra status raises it on add, lowers it on
        // remove). Plain boolean — undefined = unprotected.
        blocksBadStatuses?: boolean;
        // Job progression: one bucket per job id (xp, enhancement
        // picks, mastery). The jobs/progression helpers own it.
        jobProgress?: Record<string, JobProgressState>;
        // worldTest extension: every job the character has held, in
        // learning order (the current one included). The second skill
        // slot only offers jobs from this list.
        heldJobs?: string[];
        // worldTest extension: the job whose ladder feeds the second
        // skill slot (undefined = empty slot). Its skills are the ones
        // that job taught the character while it was held.
        secondaryJobId?: JobsId;
        // worldTest extension: the two passive slots (the 3rd and 4th
        // skill slots). Passive skills equipped there are always on, even
        // when the job that teaches them is not held.
        passiveSlots?: Array<string | null>;

        // The five-hole loadout (undefined until the character equips).
        loadout?: CharacterLoadout;
        // The character's own equippability policy (abilities set it);
        // unset fields inherit from the held job.
        equipmentPolicy?: EquipmentPolicy;
    }

    interface StatusDefinition {
        // Skill ids the bearer knows while this status is active.
        grantsSkills?: string[];
        // The status's internal counter (used by ramping statuses like
        // the Gate: each attack raises it and re-applies the modifiers).
        stacks?: number;
        // Good or bad: drives removal effects like the healer's Dispel
        // (positive = a buff, negative = a debuff/ailment).
        polarity?: 'positive' | 'negative';
        // The Cover skill: while the bearer holds this status, the
        // given share of the next non-status hit it receives is
        // redirected to the coverer. Consumed after one hit; the same
        // name guarantees only the last Cover is in effect.
        cover?: { coverer: Character; percent: number };
        // Persistent statuses survive the battle-end cleanup (Corpse
        // Carrying travels with the character between battles). Dispel
        // and the cleanup skip them.
        persistent?: boolean;
        // Crew passive: count living allies whose held job is jobId and
        // grant each of them attack + count * attackPerMember.
        crew?: { jobId: string; attackPerMember: number };
        // Team aura: while the holder lives, every member of its team
        // (the holder included) receives these fixed bonuses. The
        // holder's death ends the aura.
        aura?: { attack?: number; defence?: number; speed?: number; magic?: number };
        // Set on the internal effect statuses synced from an aura: the
        // aura's name, used to remove them when the holder dies.
        auraSource?: string;
        // The human turn count of a temporal status (the descriptions'
        // number: "for N turns"). Displayed by tooltips; the engine
        // keeps using the internal duration ticks.
        turns?: number;
    }

}


