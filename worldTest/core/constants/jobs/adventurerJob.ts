import { JOBS_ID } from '@core/types/jobs';
import { Job } from '../../jobs/Job';
import { EQUIPMENT_TYPES } from '../../types/equipment';

export const ADVENTURER_JOB = new Job(
    JOBS_ID.ADVENTURER_JOB,
    'Adventurer',
    [EQUIPMENT_TYPES.weapon.any, EQUIPMENT_TYPES.accessory.any],
);
