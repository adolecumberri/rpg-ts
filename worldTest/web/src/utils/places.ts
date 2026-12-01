import { PLACES_BY_ID } from '@core';
import type { PlaceId } from '@core';

export type { PlaceId };

/** True when the string is a known place id. */
export function isPlaceId(value: string): value is PlaceId {
    return value in PLACES_BY_ID;
}
