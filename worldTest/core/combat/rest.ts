import type { Character } from '../../../src';

/**
 * The post-battle rest rule: survivors return to full hp and mana is
 * drained back to zero (the next battle refills it to the configured
 * start amount). Shared by the session and the dev roguelite bench.
 */
export function restCharacters(characters: Iterable<Character>): void {
    for (const character of characters) {
        character.stats.hp = character.stats.totalHp;
        character.stats.isAlive = 1;
        character.stats.mana = 0;
    }
}
