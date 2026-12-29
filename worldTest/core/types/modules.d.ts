import { ReactionHandler } from '../damage';

import { ItemDefinition, Character, StatusDefinition } from '@rpg';
import { CharacterLoadout, EquipmentPolicy } from '../equipment/loadout';
import type { EquipmentSlot, SlotDefinition } from './equipment';
import { GrowthProfile } from '../config';
import { JobProgressState } from '../jobs';
import { JobsId } from './jobs';
import type { AffinityProgressState } from '../affinities';
import type { AffinityId } from './affinities';
import type { CharacterAiProfile } from '../combat/combatAi';
import type { MissionPartyOwner } from '../missions/transport/party';

declare module '@rpg' {

    interface Character {
        // Runtime-only role for travel missions: never serialized.
        missionRole?: MissionPartyOwner;
        // Authored combat personality (never serialized).
        ai?: CharacterAiProfile;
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
        // Invisible per-character stat seed + variance/handicap dials
        // stamped at generation and persisted across saves & level-ups.
        seed?: number;
        variancePercent?: number;
        handicapPercent?: number;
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
        // Fixed per-character Affinity (Gate / natural power, separate from
        // elemental damage `affinities`) and its story-driven progression bucket.
        affinityId?: AffinityId;
        affinityProgress?: AffinityProgressState;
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
        // Per-character slot rules; unset = DEFAULT_LOADOUT.
        loadoutSlots?: Record<EquipmentSlot, SlotDefinition>;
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


