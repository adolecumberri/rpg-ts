// The travel encounter odds live here, not inside the roll function.
export const TRAVEL_ENCOUNTER_RATIOS = {
    unique: 0.01,
    very_rare: 0.03,
    rare: 0.08,
    common: 0.20,
} as const;

export type TravelEncounterRatios = {
    unique: number;
    very_rare: number;
    rare: number;
    common: number;
};
