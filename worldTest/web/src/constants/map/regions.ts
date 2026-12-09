import type { IconId } from '../../ui/icons/Icon';
import { COUNTRY_ENABLED } from './countryEnabled';
import { COUNTRY_IDS, REGION_IDS } from './ids';
import type { CountryId, RegionId } from './ids';
import fergelOesteImg from '../../../../assets/maps/icons/fergel_oeste.webp';
import fergelSuroesteImg from '../../../../assets/maps/icons/fergel_suroeste.webp';
import fergelNorteImg from '../../../../assets/maps/icons/fergel_norte.webp';
import fergelCentroImg from '../../../../assets/maps/icons/fergel_centro.webp';
import fergelSuresteImg from '../../../../assets/maps/icons/fergel_sureste.webp';
import fergelEsteImg from '../../../../assets/maps/icons/fergel_este.webp';
import fergelIslasImg from '../../../../assets/maps/icons/fergel_islas.webp';
import timbretSuresteImg from '../../../../assets/maps/icons/timbret_sureste.webp';
import timbretNoresteImg from '../../../../assets/maps/icons/timbret_noreste.webp';
import timbretNoroesteImg from '../../../../assets/maps/icons/timbret_noroeste.webp';
import timbretSuroesteImg from '../../../../assets/maps/icons/timbret_suroeste.webp';

export type RegionData = {
    id: RegionId;
    countryId: CountryId;
    name: string;
    description: string;
    maskColor: string;
    value: number;
    icon: IconId;
    position: { x: number; y: number };
    camera: { x: number; y: number; zoom: number };
    selectable?: boolean;
    cloud?: { src: string; x: number; y: number };
    image?: { src: string };
};

const ALL_REGIONS: readonly RegionData[] = [
    // ---- Fergel ----
    {
        id: REGION_IDS.fergel_oeste,
        countryId: COUNTRY_IDS.fergel,
        name: 'Oeste',
        description: 'Western region of Fergel.',
        maskColor: '#14ff00',
        value: 100,
        icon: 'default',
        position: { x: 744, y: 1592 },
        image: { src: fergelOesteImg },
        camera: { x: 744, y: 1592, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_suroeste,
        countryId: COUNTRY_IDS.fergel,
        name: 'Suroeste',
        description: 'South-western region of Fergel.',
        maskColor: '#00ffd2',
        value: 100,
        icon: 'default',
        position: { x: 984, y: 1760 },
        image: { src: fergelSuroesteImg },
        camera: { x: 984, y: 1760, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_norte,
        countryId: COUNTRY_IDS.fergel,
        name: 'Norte',
        description: 'Northern region of Fergel.',
        maskColor: '#00d7ff',
        value: 100,
        icon: 'default',
        position: { x: 1096, y: 1512 },
        image: { src: fergelNorteImg },
        camera: { x: 1096, y: 1512, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_centro,
        countryId: COUNTRY_IDS.fergel,
        name: 'Centro',
        description: 'Central region of Fergel.',
        maskColor: '#0076ff',
        value: 100,
        icon: 'default',
        position: { x: 1048, y: 1584 },
        image: { src: fergelCentroImg },
        camera: { x: 1048, y: 1584, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_sureste,
        countryId: COUNTRY_IDS.fergel,
        name: 'Sureste',
        description: 'South-eastern region of Fergel.',
        maskColor: '#00ff6c',
        value: 100,
        icon: 'default',
        position: { x: 1200, y: 1648 },
        image: { src: fergelSuresteImg },
        camera: { x: 1200, y: 1648, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_este,
        countryId: COUNTRY_IDS.fergel,
        name: 'Este',
        description: 'Eastern region of Fergel.',
        maskColor: '#98ff00',
        value: 100,
        icon: 'default',
        position: { x: 1384, y: 1632 },
        image: { src: fergelEsteImg },
        camera: { x: 1384, y: 1632, zoom: 3 },
    },
    {
        id: REGION_IDS.fergel_islas,
        countryId: COUNTRY_IDS.fergel,
        name: 'Islas',
        description: 'Southern islands of Fergel.',
        maskColor: '#e4ff00',
        value: 100,
        icon: 'default',
        position: { x: 1208, y: 1768 },
        image: { src: fergelIslasImg },
        camera: { x: 1208, y: 1768, zoom: 3 },
    },
    // ---- Timbret ----
    {
        id: REGION_IDS.timbret_sureste,
        countryId: COUNTRY_IDS.timbret,
        name: 'Sureste',
        description: 'South-eastern region of Timbret.',
        maskColor: '#b800ff',
        value: 200,
        icon: 'default',
        position: { x: 600, y: 1624 },
        image: { src: timbretSuresteImg },
        camera: { x: 600, y: 1624, zoom: 3 },
    },
    {
        id: REGION_IDS.timbret_noreste,
        countryId: COUNTRY_IDS.timbret,
        name: 'Noreste',
        description: 'North-eastern region of Timbret.',
        maskColor: '#7000ff',
        value: 200,
        icon: 'default',
        position: { x: 568, y: 1432 },
        image: { src: timbretNoresteImg },
        camera: { x: 568, y: 1432, zoom: 3 },
    },
    {
        id: REGION_IDS.timbret_noroeste,
        countryId: COUNTRY_IDS.timbret,
        name: 'Noroeste',
        description: 'North-western region of Timbret.',
        maskColor: '#3400ff',
        value: 200,
        icon: 'default',
        position: { x: 368, y: 1424 },
        image: { src: timbretNoroesteImg },
        camera: { x: 368, y: 1424, zoom: 3 },
    },
    {
        id: REGION_IDS.timbret_suroeste,
        countryId: COUNTRY_IDS.timbret,
        name: 'Suroeste',
        description: 'South-western region of Timbret.',
        maskColor: '#ff00f5',
        value: 200,
        icon: 'default',
        position: { x: 440, y: 1688 },
        image: { src: timbretSuroesteImg },
        camera: { x: 440, y: 1688, zoom: 3 },
    },
];

export const REGIONS: readonly RegionData[] = ALL_REGIONS.filter(
    (region) => COUNTRY_ENABLED[region.countryId],
);

export const REGION_BY_ID: Partial<Record<RegionId, RegionData>> = REGIONS.reduce(
    (acc: Partial<Record<RegionId, RegionData>>, region) => {
        acc[region.id] = region;
        return acc;
    },
    {},
);
