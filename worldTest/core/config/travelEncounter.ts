// The travel encounter odds live here, not inside the roll function.
export const TRAVEL_ENCOUNTER_RATIOS = {
    rare: 0.05,
    common: 0.20,
} as const;

export type TravelEncounterRatios = {
    rare: number;
    common: number;
};
