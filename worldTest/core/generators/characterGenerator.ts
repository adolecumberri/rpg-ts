import { Character, Experience, Stats } from '../../../src';
import type { TeamPosition } from '../../../src';
import type { CharacterAiProfile } from '../combat/combatAi';
import { DEFAULT_ITEM_TABLE } from '../items';
import type { CreatureDefinition } from '../constants/creatures';
import type { Job } from '../jobs/Job';
import type { StatBlock } from '../config/growth';
import {
    DEFAULT_BASE,
    DEFAULT_GAME_VARIANCE_PERCENT,
    createCharacterSeed,
    statBlockAtLevel,
} from '../config/growth';
import { applyJobBonuses, syncCharacterPosition, wireCharacterGrowth } from '../jobs';
import { JOB_LEVEL_CAP, JOB_XP_PER_LEVEL, jobProgressOf } from '../jobs/progression';
import {
    AFFINITY_LEVEL_CAP,
    AFFINITY_XP_PER_LEVEL,
    affinityById,
    affinityProgressOf,
    applyAffinityBonuses,
} from '../affinities';
import type { AffinityId } from '@core/types/affinities';
import type { SkillId } from '../skills';
import { defaultSlotForItem, equipInto } from '../equipment/loadout';
import type { EquipmentSlot } from '../types/equipment';
import { XP } from '../xp/xpConfig';
import { ItemDefinition } from '@rpg';
import { JobsId } from '@core/types/jobs';

export type CharacterGeneratorConfig = {
    // One of the three is required: the creature, the job or a raw
    // growth definition (a job also assigns the identity and bonuses).
    creature?: CreatureDefinition;
    job?: Job;
    // A raw growth definition: the complete level-1 base plus the
    // optional per-stat ratios (the legacy fixtures use this).
    profile?: { base?: StatBlock; ratios?: StatBlock };
    level?: number;
    // Ids must be unique inside a battle; fights pass explicit ids.
    id?: string;
    name?: string;
    // Equipment references, resolved through the ITEMS constants.
    hand?: ItemDefinition;
    secondHand?: ItemDefinition;
    armor?: ItemDefinition;
    accessories?: ItemDefinition[];
    // Explicit per-character skill ids (overrides the job's defaults).
    skills?: string[];
    // The picture override: special characters keep their own profile
    // portrait (and battle sprite) instead of the held job's.
    portrait?: string;
    // Any stat overrides applied on top of the leveled profile.
    stats?: Partial<StatBlock>;
    // Advanced job/loadout build controls.
    jobLevel?: number;
    jobSkillLevels?: Record<string, number>;
    // Fixed per-character Affinity (Gate) assignment.
    affinityId?: AffinityId;
    affinityLevel?: number;
    affinitySkillLevels?: Partial<Record<SkillId, number>>;
    secondaryJobId?: JobsId;
    secondaryJobLevel?: number;
    secondaryJobSkillLevels?: Record<string, number>;
    passiveSlots?: Array<string | null>;
    // Explicit five-hole loadout: hole index -> item id.
    loadout?: { slot: EquipmentSlot; itemId: string }[];
    position?: TeamPosition;
    // Authored combat personality (brute/hexer/guardian or custom).
    ai?: CharacterAiProfile;
    /** Invisible per-character seed (auto-generated when variancePercent > 0). */
    seed?: number;
    /** Invisible per-stat ±% variance (defaults to DEFAULT_GAME_VARIANCE_PERCENT = 12). */
    variancePercent?: number;
    /** Uniform stat handicap in % (e.g. -10 nerfs enemies 10%, +8 buffs hero 8%). */
    handicapPercent?: number;
};

export function characterGenerator(config: CharacterGeneratorConfig): Character {
    if (!config.creature && !config.job && !config.profile) {
        throw new Error('characterGenerator needs a creature, a job or a profile.');
    }

    const level = config.level ?? 1;
    // The level-1 base: creatures and raw profiles declare complete
    // values; jobs sit on the common DEFAULT_BASE (their own base
    // travels as statBonuses, applied below).
    const base: StatBlock = config.creature ?
        config.creature.base :
        config.profile?.base ?? DEFAULT_BASE;
    // The per-level gains: the creature's, the job's or the raw
    // profile's ratios; none = the neutral default (ratio 1).
    const ratios: StatBlock = config.creature ?
        (config.creature.growth ?? {}) :
        config.job?.growth ?? config.profile?.ratios ?? {};

    const variancePercent = config.variancePercent ?? DEFAULT_GAME_VARIANCE_PERCENT;
    const handicapPercent = config.handicapPercent ?? 0;
    const seed = config.seed ?? (variancePercent > 0 ? createCharacterSeed() : undefined);
    const scaling = { seed, variancePercent, handicapPercent };

    // A lone hp override sets both hp and totalHp (the old generator's
    // contract: the merged hp filled both fields).
    const overrides = { ...(config.stats ?? {}) };
    if (overrides.hp !== undefined && overrides.totalHp === undefined) {
        overrides.totalHp = overrides.hp;
    }

    const character = new Character({
        id: config.id ?? `${config.creature?.id ?? config.job?.id ?? 'character'}_${level}`,
        name: config.name ?? config.creature?.name ?? config.job?.title ?? 'Character',
        stats: new Stats({ ...statBlockAtLevel(base, ratios, level, scaling), ...overrides }),
        // The level travels with the character (XP thresholds and the
        // over-level rules read it), not only with the stat block.
        experience: new Experience({ level, baseXpToLevel: XP.perLevel, xpGrowthFactor: 1 }),
    });

    // Growth and identity. The creation ratios stay as the origin
    // (level-ups resolve the HELD job live, so job changes take effect
    // from the next level).
    character.growthProfile = ratios;
    if (seed !== undefined) character.seed = seed;
    if (variancePercent) character.variancePercent = variancePercent;
    if (handicapPercent) character.handicapPercent = handicapPercent;
    wireCharacterGrowth(character);
    if (config.creature) {
        character.speciesId = config.creature.id;
        if (config.creature.affinities) character.affinities = { ...config.creature.affinities };
    }
    // The picture override: stamped once at creation, never re-derived.
    if (config.portrait) {
        character.portraitId = config.portrait;
    }
    if (config.job) {
        character.jobId = config.job.id;
        // The first held job: the second skill slot may only offer jobs
        // the character has held, never the one it currently holds.
        character.heldJobs = [config.job.id];
        if (config.jobLevel !== undefined) {
            const clampedJobLevel = Math.min(JOB_LEVEL_CAP, Math.max(1, config.jobLevel));
            const progress = jobProgressOf(character, config.job.id);
            progress.xp = (clampedJobLevel - 1) * JOB_XP_PER_LEVEL;
            if (clampedJobLevel >= JOB_LEVEL_CAP) progress.mastered = true;
        }
        applyJobBonuses(character, config.job);
        // Visual battle row: the job owns it (no gameplay effect).
        character.position = config.job.position;
        if (config.jobSkillLevels) {
            jobProgressOf(character, config.job.id).skillLevels = {
                ...config.jobSkillLevels,
            };
        }
    }
    if (config.affinityId) {
        const affinity = affinityById(config.affinityId);
        if (affinity) {
            character.affinityId = affinity.id;
            const progress = affinityProgressOf(character);
            if (config.affinityLevel !== undefined) {
                const clamped = Math.min(AFFINITY_LEVEL_CAP, Math.max(1, config.affinityLevel));
                progress.xp = (clamped - 1) * AFFINITY_XP_PER_LEVEL;
                if (clamped >= AFFINITY_LEVEL_CAP) progress.mastered = true;
            }
            if (config.affinitySkillLevels) {
                progress.skillLevels = { ...config.affinitySkillLevels };
            }
            applyAffinityBonuses(character, affinity);
        }
    }
    if (config.secondaryJobId) {
        character.heldJobs = [
            ...(character.heldJobs ?? []),
            config.secondaryJobId,
        ];
        character.secondaryJobId = config.secondaryJobId;
        if (config.secondaryJobLevel !== undefined) {
            jobProgressOf(character, config.secondaryJobId).xp = Math.max(
                0,
                (config.secondaryJobLevel - 1) * JOB_XP_PER_LEVEL,
            );
        }
        if (config.secondaryJobSkillLevels) {
            jobProgressOf(character, config.secondaryJobId).skillLevels = {
                ...config.secondaryJobSkillLevels,
            };
        }
    }
    if (config.passiveSlots) character.passiveSlots = [...config.passiveSlots];
    if (config.position) character.position = config.position;
    if (config.ai) character.ai = { ...config.ai, weights: { ...config.ai.weights } };

    // Equipment: the five-hole loadout is the canonical home; items it
    // cannot hold (untyped weapons like the stick or the sickle) fall
    // back to the legacy manager, where combat still counts them.
    const equip = (ref?: ItemDefinition, preferredSlot?: EquipmentSlot) => {
        if (!ref || !DEFAULT_ITEM_TABLE.has(ref.id)) return;
        const item = DEFAULT_ITEM_TABLE.createItem(ref.id);
        const slot = preferredSlot ?? defaultSlotForItem(character, item);
        if (!slot) return;
        equipInto(character, slot, item);
    };
    equip(config.hand, 'hand');
    equip(config.secondHand, 'hand');
    equip(config.armor, 'armor');
    for (const accessory of config.accessories ?? []) {
        equip(accessory, 'accessory');
    }
    // Derive row from job + equipped gear, unless the caller pinned an
    // explicit formation override (e.g. authored enemy formations in FIGHTS).
    syncCharacterPosition(character);
    if (config.position) character.position = config.position;
    for (const entry of config.loadout ?? []) {
        if (!DEFAULT_ITEM_TABLE.has(entry.itemId)) continue;
        equipInto(character, entry.slot, DEFAULT_ITEM_TABLE.createItem(entry.itemId));
    }

    // SKILL_SPECS: the explicit kit travels with the character (no global
    // map mutation); skillIdsOf reads it first.
    if (config.skills && config.skills.length > 0) {
        character.skillIds = [...config.skills];
    }

    return character;
}

/** Generate a whole group with the same generator contract. */
export function characterGroupGenerator(configs: CharacterGeneratorConfig[]): Character[] {
    return configs.map((config) => characterGenerator(config));
}
