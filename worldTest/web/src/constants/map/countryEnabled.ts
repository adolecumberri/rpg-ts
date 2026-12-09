import type { CountryId } from './ids';

/**
 * Feature flags for map countries. Disabled countries stay in data
 * but are hidden from rendering, fog, and hit-testing until art lands.
 */
export const COUNTRY_ENABLED: Record<CountryId, boolean> = {
    fergel: true,
    timbret: false,
};
