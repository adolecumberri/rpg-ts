import type { Character } from '../../../src';
import type { Level } from '../types/level';
import { clampLevel } from '../types/level';
import { MISSION_JOB_XP, MISSION_TYPE, XP } from './xpConfig';
import type { MissionType } from './xpConfig';

export type XpGrant = {
    character: Character;
    gained: number;
    levels: number;
};

export type CombatXpOptions = {
    // The character that landed the killing blow.
    killer: Character;
    // The other alive party members (assists).
    allies: Character[];
    // Level of the defeated creature.
    creatureLevel: number;
    // When set, the killer receives exactly this amount and nobody else does.
    customXp?: number;
};

/**
 * Individual combat experience model (FFTA2-style):
 * - the killer gets XP.kill (+3 per enemy killed),
 * - every other alive ally gets XP.assist (+1),
 * - customXp overrides everything: the killer receives exactly that.
 */
export function grantCombatXp(options: CombatXpOptions): XpGrant[] {
    const { killer, allies, creatureLevel, customXp } = options;
    const grants: XpGrant[] = [];

    if (customXp !== undefined) {
        grants.push({
            character: killer,
            gained: customXp,
            levels: killer.experience.gain(customXp),
        });
        return grants;
    }

    const overleveled = killer.experience.level >= creatureLevel + XP.overlevelGap;
    const killXp = overleveled ? XP.overlevelKill : XP.kill;
    grants.push({
        character: killer,
        gained: killXp,
        levels: killer.experience.gain(killXp),
    });

    for (const ally of allies) {
        if (ally.id === killer.id) continue;
        grants.push({
            character: ally,
            gained: XP.assist,
            levels: ally.experience.gain(XP.assist),
        });
    }

    return grants;
}

/**
 * Dynamic mission completion XP:
 *   max(0, 60 + (missionLevel - characterLevel) * 6)
 * Floors at 0 when a character is 10+ levels above the mission;
 * combat kills still grant their own +3 XP per enemy.
 */
export function calculateMissionXp(missionLevel: Level, characterLevel: number): number {
    const safeCharLevel = clampLevel(characterLevel);
    const raw = XP.missionBase + (missionLevel - safeCharLevel) * XP.missionPerLevelDelta;
    return Math.max(XP.missionMin, Math.round(raw));
}

/**
 * Grants dynamic mission completion XP to each character based on
 * the mission's conceptual level and each character's current level.
 */
export function grantMissionXp(
    characters: Iterable<Character>,
    missionLevel: Level,
): XpGrant[] {
    const grants: XpGrant[] = [];
    for (const character of characters) {
        const gained = calculateMissionXp(missionLevel, character.experience.level);
        const levels = gained > 0 ? character.experience.gain(gained) : 0;
        grants.push({ character, gained, levels });
    }
    return grants;
}

/**
 * Resolves the global crew Job XP from the MISSION_JOB_XP dictionary:
 * - STANDARD: 60
 * - TRANSPORT: 50
 * - DISPATCH: 30 per character sent
 */
export function missionJobXpFor(missionType: MissionType, sentCount = 1): number {
    const base = MISSION_JOB_XP[missionType];
    if (missionType === MISSION_TYPE.DISPATCH) {
        return base * Math.max(0, Math.round(sentCount));
    }
    return base;
}
