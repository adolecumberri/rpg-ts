import { PLACES_BY_ID } from '@core';
import type { PlaceId } from '@core';

export type { PlaceId };

/** True when the string is a known own place id (rejects prototype keys). */
export function isPlaceId(value: string): value is PlaceId {
    return Object.prototype.hasOwnProperty.call(PLACES_BY_ID, value);
}
