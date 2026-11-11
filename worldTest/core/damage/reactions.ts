import type { Character } from '../../../src';
import type { ReactionHandler } from './contracts';

// Reactive pieces carried by a character: they fire when the bearer is
// attacked. SKILL_SPECS (or any other system) attach these pieces; the damage
// resolver only invokes them, it never knows where they came from.

export type { ReactionContext, ReactionHandler, ReactionResult } from './contracts';

/**
 * Attaches a reactive piece to a character.
 */
export function addReaction(character: Character, handler: ReactionHandler): void {
    if (!character.reactions) character.reactions = [];
    character.reactions.push(handler);
}

/**
 * Removes a reactive piece from a character (by reference: each
 * attachment creates its own piece, so this can never remove another
 * system's piece).
 */
export function removeReaction(character: Character, handler: ReactionHandler): void {
    if (!character.reactions) return;
    character.reactions = character.reactions.filter((entry) => entry !== handler);
}

/**
 * The reactive pieces a character carries.
 */
export function reactionsOf(character: Character): ReactionHandler[] {
    return character.reactions ?? [];
}
