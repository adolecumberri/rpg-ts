import type { Character, Item } from '../../../src';
import type { CharacterLoadout } from '../equipment/loadout';
import type { SavedCharacter } from './saveData';

/**
 * The loadout as save entries (one per equipped slot). Undefined when
 * the character never used the loadout.
 */
export function serializeLoadout(character: Character): SavedCharacter['loadout'] {
    const loadout: CharacterLoadout | undefined = character.loadout;
    if (!loadout) return undefined;
    const entries: { hole: number; itemId: string }[] = [];
    for (let index = 0; index < loadout.holes.length; index++) {
        const item = loadout.holes[index];
        if (item) {
            entries.push({ hole: index, itemId: item.id });
        }
    }
    return entries;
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
            mana: character.stats.mana,
            totalMana: character.stats.totalMana,
        },
        equipment: Object.entries(character.equipment.getAllSlots())
            .filter(([, item]) => Boolean(item))
            .map(([slot, item]) => ({ slot, itemId: (item as Item).id })),
        loadout: serializeLoadout(character),
        // Job progression: every job's bucket (xp, picks, mastery).
        jobProgress: character.jobProgress ? Object.entries(character.jobProgress).map(
            ([jobId, state]) => ({ jobId, ...state }),
        ) : undefined,
    };
}
