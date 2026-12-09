import type { TravelBagTier } from './encounterBag';

// The typed travel events the encounter marble bags can hold. The engine only
// needs the data; the UI/combat layer decides what to do with each kind.
export type TravelEventKind = 'battle' | 'dialogue' | 'treasure' | 'nothing';

export type TravelEventEffect = {
    gold?: number;
    items?: { itemId: string; quantity: number }[];
    cargo?: { integrity?: number; quantity?: number };
};

export type TravelEventDefinition = {
    id: string;
    title: string;
    rarity: TravelBagTier;
    kind: TravelEventKind;
    /** Number of marbles (appearances) this event contributes to its bag (default 1). */
    appearances?: number;
    /** Optional places where this event can trigger (omitted = anywhere). */
    placeIds?: string[];
    // For battle events: the FIGHTS id or a generated fight id.
    fightId?: string;
    // For dialogue events: the dialogue lines id.
    dialogueId?: string;
    effects?: TravelEventEffect;
    message?: string;
};

export type TravelEventBag = Record<TravelBagTier, TravelEventDefinition[]>;
