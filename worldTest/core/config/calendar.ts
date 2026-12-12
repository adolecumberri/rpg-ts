// Fixed values of the calendar: 12 months of 6 days, indexed 0-11 so
// content can gate missions/battles by month index. Months 0-2 are
// primavera, 3-5 verano, 6-8 otoño, 9-11 invierno.

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type SeasonDefinition = {
    id: SeasonId;
    name: string;
    icon: string;
    months: number[];
};

export const CALENDAR = {
    months: [
        'Verdarzo',
        'Rojibril',
        'Rosayo',
        'Amarunio',
        'Dorulio',
        'Platosto',
        'Ceniciembre',
        'Azubre',
        'Granabre',
        'Violembre',
        'Negrinero',
        'Celebrero',
    ],
    daysPerMonth: 6,
    seasons: [
        { id: 'spring', name: 'Primavera', icon: 'local_florist', months: [0, 1, 2] },
        { id: 'summer', name: 'Verano', icon: 'wb_sunny', months: [3, 4, 5] },
        { id: 'autumn', name: 'Otoño', icon: 'eco', months: [6, 7, 8] },
        { id: 'winter', name: 'Invierno', icon: 'ac_unit', months: [9, 10, 11] },
    ] as SeasonDefinition[],
} as const;
