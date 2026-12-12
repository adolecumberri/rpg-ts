import type { FightId } from '../../config/fights';
import type { PlaceId } from '../../constants/placeIds';
import type { TravelBagTier } from './encounterBag';
import type { TransportCargoDelta, TransportItemGrant } from './types';

// The typed travel events the encounter marble bags can hold. The engine only
// needs the data; the UI/combat layer decides what to do with each kind.
export type TravelEventKind = 'battle' | 'dialogue' | 'treasure' | 'nothing';

export type TravelEventEffect = {
    gold?: number;
    items?: TransportItemGrant[];
    cargo?: TransportCargoDelta;
};

export type TravelEventDefinition = {
    id: string;
    title: string;
    rarity: TravelBagTier;
    kind: TravelEventKind;
    /** Number of marbles (appearances) this event contributes to its bag (default 1). */
    appearances?: number;
    /** Optional places where this event can trigger (omitted = anywhere). */
    placeIds?: PlaceId[];
    // For battle events: a registered FIGHTS id.
    fightId?: FightId;
    // For dialogue events: the dialogue lines id.
    dialogueId?: string;
    effects?: TravelEventEffect;
    message?: string;
};

export type TravelEventBag = Record<TravelBagTier, TravelEventDefinition[]>;
