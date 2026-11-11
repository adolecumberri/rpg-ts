import type { Job } from '../../jobs/Job';
import { ADVENTURER_JOB } from './adventurerJob';
import { ARCHER_JOB } from './archerJob';
import { HEALER_JOB } from './healerJob';
import { PIRATE_JOB } from './pirateJob';
import { SOLDIER_JOB } from './soldierJob';

export { ADVENTURER_JOB, ARCHER_JOB, HEALER_JOB, PIRATE_JOB, SOLDIER_JOB };

// Every job a character may hold, in picker order.
export const ALL_JOBS: Job[] = [SOLDIER_JOB, ARCHER_JOB, HEALER_JOB, PIRATE_JOB, ADVENTURER_JOB];
