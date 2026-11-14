import { Character } from '../../../src';
import type { FightDefinition } from '../combat/fightTypes';
import { CREATURES } from '../constants/creatures';
import { ARCHER_JOB, HEALER_JOB, SOLDIER_JOB } from '../constants/jobs';
import type { Job } from '../jobs/Job';
import { characterGenerator } from './characterGenerator';

export type GeneratedBattleSpec = {
    id: string;
    placeId?: string;
    mode?: 'turn' | 'hybrid';
    // The player's level when the battle is generated.
    level: number;
    // Negative values make the group weaker; clamped so level >= 1.
    levelOffset?: number;
    count: number;
    jobs?: Job[];
    namePrefix?: string;
    onWin?: FightDefinition['onWin'];
    onLose?: FightDefinition['onLose'];
    onFlee?: FightDefinition['onFlee'];
};

const DEFAULT_JOBS = [SOLDIER_JOB, ARCHER_JOB, HEALER_JOB];

/** Generate the enemy group for a battle specification. */
export function generateBattleGroup(spec: GeneratedBattleSpec): Character[] {
    const level = Math.max(1, Math.round(spec.level + (spec.levelOffset ?? 0)));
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
        placeId: spec.placeId,
        enemies: () => generateBattleGroup(spec),
        onWin: spec.onWin,
        onLose: spec.onLose,
        onFlee: spec.onFlee,
    };
}

// A small creature-group helper for non-human battles.
export function generateCreatureGroup(
    idPrefix: string,
    level: number,
    count: number,
): Character[] {
    return Array.from({ length: Math.max(1, Math.min(6, count)) }, (_, index) =>
        characterGenerator({
            creature: CREATURES.cow,
            level: Math.max(1, level),
            id: `${idPrefix}_${index + 1}`,
        }),
    );
}
