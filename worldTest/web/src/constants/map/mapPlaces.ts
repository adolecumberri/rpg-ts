import { PLACE_IDS } from '@core';
import mapCirclesSrc from '../../../../assets/maps/icons/map_circles.webp';
import fergelLordsPlaceSrc from '../../../../assets/maps/Places/Fergel_lords_place.webp';
import fergelFarmerCampSrc from '../../../../assets/maps/Places/fergel_farmer_camp.webp';
import fergelCampSrc from '../../../../assets/maps/Places/Fergel_Camp.webp';
import fergelNorthSettlementSrc from '../../../../assets/maps/Places/Fergel_north_settlement.webp';
import fergelFaroSrc from '../../../../assets/maps/Places/Fergel_faro.webp';
import { REGION_IDS } from './ids';
import type { RegionId } from './ids';

/** Closed set of place ids that have coordinates on the world map. */
export const MAP_PLACE_IDS = [
    PLACE_IDS.FARM,
    PLACE_IDS.HAY_FIELD,
    PLACE_IDS.CAMP,
    PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
    PLACE_IDS.FERGEL_FARO,
    PLACE_IDS.PLAYA_SUR,
    PLACE_IDS.EAST_FIELD,
] as const;

export type MapPlaceId = typeof MAP_PLACE_IDS[number];

export function isMapPlaceId(value: unknown): value is MapPlaceId {
    return typeof value === 'string' && (MAP_PLACE_IDS as readonly string[]).includes(value);
}

export type MapPlace = {
    placeId: MapPlaceId;
    name: string;
    x: number;
    y: number;
    image?: string;
    marker?: { x: number; y: number };
    regionId?: RegionId;
};

/** Shared 48x16 circle sprite sheet: frame 1 normal, frame 3 (x=32) unreachable. */
export const MARKER_SPRITE = {
    src: mapCirclesSrc,
    size: 16,
    unreachableX: 32,
} as const;

export const MAP_PLACES: readonly MapPlace[] = [
    {
        placeId: PLACE_IDS.FARM,
        name: "Lord's Place",
        image: fergelLordsPlaceSrc,
        marker: { x: 1358, y: 1596 },
        regionId: REGION_IDS.fergel_este,
        x: 1344,
        y: 1589,
    },
    {
        placeId: PLACE_IDS.HAY_FIELD,
        name: 'Farmer Camp',
        image: fergelFarmerCampSrc,
        marker: { x: 1417, y: 1671 },
        regionId: REGION_IDS.fergel_este,
        x: 1407,
        y: 1695,
    },
    {
        placeId: PLACE_IDS.CAMP,
        name: 'Camp',
        image: fergelCampSrc,
        regionId: REGION_IDS.fergel_este,
        marker: { x: 1449, y: 1521 },
        x: 1470,
        y: 1510,
    },
    {
        placeId: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        name: 'North Settlement',
        image: fergelNorthSettlementSrc,
        marker: { x: 1391, y: 1506 },
        regionId: REGION_IDS.fergel_este,
        x: 1383,
        y: 1503,
    },
    {
        placeId: PLACE_IDS.FERGEL_FARO,
        name: 'Faro',
        image: fergelFaroSrc,
        regionId: REGION_IDS.fergel_este,
        marker: { x: 1332, y: 1792 },
        x: 1318,
        y: 1790,
    },
    {
        placeId: PLACE_IDS.PLAYA_SUR,
        name: 'Playa Sur',
        regionId: REGION_IDS.fergel_este,
        marker: { x: 1383, y: 1772 },
        x: 1385,
        y: 1776,
    },
    {
        placeId: PLACE_IDS.EAST_FIELD,
        name: 'East Field',
        regionId: REGION_IDS.fergel_este,
        marker: { x: 1462, y: 1612 },
        x: 1464,
        y: 1613,
    },
];

export const MAP_PLACE_BY_ID: Partial<Record<string, MapPlace>> = MAP_PLACES.reduce(
    (acc: Partial<Record<string, MapPlace>>, place) => {
        acc[place.placeId] = place;
        return acc;
    },
    {},
);
