import { ARCHER_JOB, MAGE_JOB, SOLDIER_JOB } from '@core';
import type { Job } from '@core';

/** Authored playable jobs offered in the character job-change screen. */
export const OFFERED_JOBS: readonly Job[] = [ARCHER_JOB, SOLDIER_JOB, MAGE_JOB];

/** Number of passive skill slots per character. */
export const PASSIVE_SLOT_COUNT = 2;
