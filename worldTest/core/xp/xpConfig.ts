// Fixed XP values for the FFTA2-style individual & mission progression model.
export const XP = {
    // Combat XP: small per-kill reward (still awarded when mission XP floors at 0).
    kill: 3,
    // Combat XP for every other alive party member (assists).
    assist: 1,
    // XP when the killer is this many levels (or more) above the creature.
    overlevelGap: 5,
    overlevelKill: 3,
    // Every character level needs the same flat amount of XP (FFTA2 style).
    perLevel: 100,
    // Dynamic mission completion XP: max(0, base + (missionLevel - charLevel) * perLevelDelta).
    missionBase: 60,
    missionPerLevelDelta: 6,
    missionMin: 0,
} as const;

export const MISSION_TYPE = {
    STANDARD: 'STANDARD',
    TRANSPORT: 'TRANSPORT',
    DISPATCH: 'DISPATCH',
} as const;

export type MissionType = keyof typeof MISSION_TYPE;

// Global crew Job XP per mission type (fixed 100 Job XP per level).
// DISPATCH multiplies this base by the number of characters sent.
export const MISSION_JOB_XP: Record<MissionType, number> = {
    [MISSION_TYPE.STANDARD]: 60,
    [MISSION_TYPE.TRANSPORT]: 50,
    [MISSION_TYPE.DISPATCH]: 30,
};
