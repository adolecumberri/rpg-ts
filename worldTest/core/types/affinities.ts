export const AFFINITY_ID = {
    TEST_GATE: 'TEST_GATE',
} as const;

export type AffinityId = keyof typeof AFFINITY_ID;

export const DEFAULT_AFFINITY_ID: AffinityId = AFFINITY_ID.TEST_GATE;

export function isAffinityId(value: unknown): value is AffinityId {
    return typeof value === 'string' && value in AFFINITY_ID;
}
