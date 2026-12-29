import { Character } from '../../../src';
import { ALL_JOBS } from '../constants/jobs';
import { isAffinityId } from '../types/affinities';
import { isSkillId } from '../skills';
import type { SkillId } from '../skills';
import { buildCharacterById, flatExperience } from '../config/characters';
import type { SavedCharacter } from './saveData';

/**
 * Rebuilds a character from saved data. Known characters (hero,
 * companion, ember) are rebuilt with their factories so growth
 * functions and other behaviors are restored; unknown characters
 * (e.g., recruited npcs) are rebuilt generically.
 */
export function buildCharacterFromSave(saved: SavedCharacter): Character {
    const character = buildCharacterById(saved.id) ?? new Character({
        id: saved.id,
        name: saved.name,
        experience: flatExperience(),
    });

    character.name = saved.name;
    character.stats.attack = saved.attack;
    character.stats.defence = saved.defence;
    character.stats.hp = saved.hp;
    character.stats.totalHp = saved.totalHp;
    character.stats.isAlive = saved.isAlive;
    character.stats.fatigue = saved.fatigue ?? 0;
    character.experience.level = saved.level;
    character.experience.currentXp = saved.currentXp;
    // The picture override: special characters keep their own portrait.
    if (saved.portraitId) character.portraitId = saved.portraitId;
    // Invisible per-character stat seed + variance/handicap dials.
    if (saved.seed !== undefined) character.seed = saved.seed;
    if (saved.variancePercent !== undefined) character.variancePercent = saved.variancePercent;
    if (saved.handicapPercent !== undefined) character.handicapPercent = saved.handicapPercent;
    // The worldTest stats the historic fields don't cover (speed,
    // magic...): saves made before them load at the seeded defaults.
    // Typed directly through the enhanced Statistics.
    const extra = saved.extraStats;
    if (extra) {
        if (extra.speed !== undefined) character.stats.speed = extra.speed;
        if (extra.magic !== undefined) character.stats.magic = extra.magic;
        if (extra.magicDefence !== undefined) character.stats.magicDefence = extra.magicDefence;
        if (extra.critChance !== undefined) character.stats.critChance = extra.critChance;
        if (extra.critMultiplier !== undefined) character.stats.critMultiplier = extra.critMultiplier;
        if (extra.accuracy !== undefined) character.stats.accuracy = extra.accuracy;
        if (extra.evasion !== undefined) character.stats.evasion = extra.evasion;
        if (extra.manaRegen !== undefined) character.stats.manaRegen = extra.manaRegen;
        if (extra.mana !== undefined) character.stats.mana = extra.mana;
        if (extra.totalMana !== undefined) character.stats.totalMana = extra.totalMana;
    }
    // Formation row: saves made before positions existed load at front.
    if (saved.position === 'front' || saved.position === 'center' || saved.position === 'back') {
        character.position = saved.position;
    }
    // Job progression: each job's bucket (xp, enhancement picks,
    // mastery). Old saves load with fresh buckets.
    if (saved.jobProgress && saved.jobProgress.length > 0) {
        character.jobProgress = {};
        for (const entry of saved.jobProgress) {
            character.jobProgress[entry.jobId] = {
                xp: entry.xp,
                skillLevels: { ...entry.skillLevels },
                mastered: entry.mastered,
                pendingPicks: entry.pendingPicks,
            };
        }
    }
    // The second skill slot and the held-jobs memory (optional: old
    // saves load with an empty slot and no history).
    if (saved.heldJobs && saved.heldJobs.length > 0) character.heldJobs = [...saved.heldJobs];
    if (saved.secondaryJobId) {
        const secondary = ALL_JOBS.find((job) => job.id === saved.secondaryJobId);
        if (secondary) character.secondaryJobId = secondary.id;
    }
    if (saved.passiveSlots) character.passiveSlots = [...saved.passiveSlots];
    if (isAffinityId(saved.affinityId)) character.affinityId = saved.affinityId;
    if (saved.affinityProgress) {
        const skillLevels: Partial<Record<SkillId, number>> = {};
        for (const [id, level] of Object.entries(saved.affinityProgress.skillLevels ?? {})) {
            if (isSkillId(id) && typeof level === 'number') {
                skillLevels[id] = level;
            }
        }
        character.affinityProgress = {
            xp: saved.affinityProgress.xp,
            skillLevels,
            mastered: saved.affinityProgress.mastered,
            pendingPicks: saved.affinityProgress.pendingPicks,
        };
    }

    return character;
}
