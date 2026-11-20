

export const JOBS_ID = {
    SOLDIER_JOB: 'SOLDIER_JOB',
    ARCHER_JOB: 'ARCHER_JOB',
    MAGE_JOB: 'MAGE_JOB',
    PIRATE_JOB: 'PIRATE_JOB',
    ADVENTURER_JOB: 'ADVENTURER_JOB'
} as const;

export type JobsId = keyof typeof JOBS_ID;
