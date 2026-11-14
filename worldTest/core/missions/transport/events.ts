import type { TravelEncounterRarity } from './encounterBag';

// The typed travel events the encounter bags can hold. The engine only
// needs the data; the UI/combat layer decides what to do with each kind.
export type TravelEventKind = 'battle' | 'dialogue' | 'treasure' | 'nothing';

export type TravelEventEffect = {
    gold?: number;
    items?: { itemId: string; quantity: number }[];
    cargo?: { integrity?: number; quantity?: number };
};

export type TravelEventDefinition = {
    id: string;
    rarity: Exclude<TravelEncounterRarity, 'none'>;
    kind: TravelEventKind;
    // For battle events: the FIGHTS id or a generated fight id.
    fightId?: string;
    // For dialogue events: the dialogue lines id.
    dialogueId?: string;
    effects?: TravelEventEffect;
    message?: string;
};

export type TravelEventBag = {
    common: TravelEventDefinition[];
    rare: TravelEventDefinition[];
};
