import { Character } from '../../../src';
import type { FightDefinition } from '../combat/fightTypes';
import { CREATURES } from '../constants/creatures';
import { ARCHER_JOB, SOLDIER_JOB, MAGE_JOB } from '../constants/jobs';
import type { Job } from '../jobs/Job';
import { MIN_LEVEL, clampLevel } from '../types/level';
import type { Level } from '../types/level';
import { characterGenerator } from './characterGenerator';

export type GeneratedBattleSpec = {
    id: string;
    placeId?: string;
    mode?: 'turn' | 'hybrid';
    // Base conceptual level (1..100). Optional when the fight scales to the
    // launching mission's level at runtime (falls back to 1).
    level?: Level;
    // Negative values make the group weaker; clamped to 1..100.
    levelOffset?: number;
    count: number;
    jobs?: Job[];
    namePrefix?: string;
    onWin?: FightDefinition['onWin'];
    onLose?: FightDefinition['onLose'];
    onFlee?: FightDefinition['onFlee'];
};

const DEFAULT_JOBS = [SOLDIER_JOB, ARCHER_JOB, MAGE_JOB];

/**
 * Resolves a Level (1..100) anchored to a mission's conceptual level
 * with an optional offset (e.g. -1 for grunts, +1 for elites).
 */
export function levelNear(missionLevel: Level, offset = 0): Level {
    return clampLevel(missionLevel + offset);
}

/** Generate the enemy group for a battle specification. */
export function generateBattleGroup(spec: GeneratedBattleSpec): Character[] {
    const level = levelNear(spec.level ?? MIN_LEVEL, spec.levelOffset ?? 0);
    const count = Math.max(1, Math.min(6, Math.round(spec.count)));
    const jobs = spec.jobs && spec.jobs.length > 0 ? spec.jobs : DEFAULT_JOBS;
    const prefix = spec.namePrefix ?? 'Enemy';

    return Array.from({ length: count }, (_, index) => {
        const job = jobs[index % jobs.length];
        return characterGenerator({
            job,
            level,
            id: `${spec.id}_${index + 1}`,
            name: `${prefix} ${index + 1}`,
        });
    });
}

export function generatedFight(spec: GeneratedBattleSpec): FightDefinition {
    return {
        id: spec.id,
        mode: spec.mode ?? 'turn',
        level: spec.level !== undefined ? levelNear(spec.level, spec.levelOffset ?? 0) : undefined,
        placeId: spec.placeId,
        enemies: (missionLevel) => generateBattleGroup({
            ...spec,
            level: missionLevel ?? spec.level ?? MIN_LEVEL,
        }),
        onWin: spec.onWin,
        onLose: spec.onLose,
        onFlee: spec.onFlee,
    };
}

// A small creature-group helper for non-human battles.
export function generateCreatureGroup(
    idPrefix: string,
    level: Level,
    count: number,
): Character[] {
    return Array.from({ length: Math.max(1, Math.min(6, count)) }, (_, index) =>
        characterGenerator({
            creature: CREATURES.cow,
            level,
            id: `${idPrefix}_${index + 1}`,
        }),
    );
}
