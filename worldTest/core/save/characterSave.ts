import type { Character } from '../../../src';
import type { EquipmentSlot } from '../types/equipment';
import type { CharacterLoadout } from '../equipment/loadout';
import type { SavedCharacter } from './saveData';

/**
 * The loadout as save entries (one per equipped slot). Undefined when
 * the character never used the loadout.
 */
export function serializeLoadout(character: Character): SavedCharacter['loadout'] {
    const loadout: CharacterLoadout | undefined = character.loadout;
    if (!loadout) return undefined;
    return Object.entries(loadout.items).flatMap(([slot, items]) =>
        (items ?? []).map((item, index) => ({ slot: slot as EquipmentSlot, index, itemId: item.id })),
    );
}

/** One character as save data. Pure: no session access. */
export function serializeCharacter(character: Character): SavedCharacter {
    return {
        id: character.id,
        name: character.name,
        attack: character.stats.attack,
        defence: character.stats.defence,
        hp: character.stats.hp,
        totalHp: character.stats.totalHp,
        isAlive: character.stats.isAlive,
        fatigue: character.stats.fatigue,
        position: character.position,
        level: character.experience.level,
        currentXp: character.experience.currentXp,
        jobId: character.jobId,
        aiId: character.ai?.id,
        portraitId: character.portraitId,
        seed: character.seed,
        variancePercent: character.variancePercent,
        handicapPercent: character.handicapPercent,
        // The jobs the character has held (the second-slot picker only
        // offers them) and the second slot's job.
        heldJobs: character.heldJobs,
        secondaryJobId: character.secondaryJobId,
        passiveSlots: character.passiveSlots,
        // The worldTest stats are part of the enhanced Statistics.
        extraStats: {
            speed: character.stats.speed,
            magic: character.stats.magic,
            magicDefence: character.stats.magicDefence,
            critChance: character.stats.critChance,
            critMultiplier: character.stats.critMultiplier,
            accuracy: character.stats.accuracy,
            evasion: character.stats.evasion,
            manaRegen: character.stats.manaRegen,
            mana: character.stats.mana,
            totalMana: character.stats.totalMana,
        },
        loadout: serializeLoadout(character),
        // Job progression: every job's bucket (xp, picks, mastery).
        jobProgress: character.jobProgress ? Object.entries(character.jobProgress).map(
            ([jobId, state]) => ({ jobId, ...state }),
        ) : undefined,
        affinityId: character.affinityId,
        affinityProgress: character.affinityProgress ? {
            xp: character.affinityProgress.xp,
            skillLevels: { ...character.affinityProgress.skillLevels },
            mastered: character.affinityProgress.mastered,
            pendingPicks: character.affinityProgress.pendingPicks,
        } : undefined,
    };
}
