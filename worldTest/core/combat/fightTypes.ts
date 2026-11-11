import type { Character } from '../../../src';

/** The mission operations the fight outcome hooks need. */
export type FightMission = {
    takeFlag(flag: string): void;
    fail(): void;
};

/**
 * One story fight definition. This lives outside config/fights.ts so
 * combat code can depend on the shape without importing the content
 * module (and its character generator).
 */
export type FightDefinition = {
    id: string;
    // Which combat flow renders the fight. 'turn' is the classic
    // pick-and-resolve battle; 'hybrid' runs automatic fighters on the
    // tick engine while the player still picks their own actions
    // (defaults to 'turn').
    mode?: 'turn' | 'hybrid';
    // The place the battle happens in (used by dev replays and the
    // battle-end bookkeeping).
    placeId?: string;
    // Enemies, generated when the battle starts.
    enemies: () => Character[];
    // World npc ids that fight as the enemies instead (the camp's own
    // people in the sparring matches): resolved from the session's
    // places when the battle starts. Non-lethal: the session restores
    // their hp after the fight.
    enemyIds?: string[];
    // Extra generated allies beyond the player's team (throwaways: they
    // fight once and their stats are not persisted).
    allies?: () => Character[];
    // Roster characters that join the battle automatically. Unlike the
    // generated allies they are the real owned characters, so the hp and
    // XP they earn in the battle are persisted with the save.
    allyIds?: string[];
    // When set, the player controls this character instead of their own
    // party (resolved from the team, then the roster, then the world
    // npcs). The player's party members stay out of the battle.
    manualId?: string;
    // Outcome hooks: the mission that triggered the fight is passed in
    // (undefined when the fight had no mission).
    onWin?: (mission: FightMission | undefined) => void;
    onFlee?: (mission: FightMission | undefined) => void;
    onLose?: (mission: FightMission | undefined) => void;
};
