import type { Character } from '../../../../src';
import type { StoryCondition } from '../../story';
import type { GeneratedBattleSpec } from '../../generators/battleGenerator';
import { JobsId } from '@core/types/jobs';
import { ItemId } from '@core/constants/items';
import type { TravelBagTier } from './encounterBag';
import type { TravelEventDefinition } from './events';

// ---------------------------------------------------------------------------
// Transport mission definitions and run state.
//
// This is the engine skeleton: accepted instances, FIFO origin triggers,
// waypoint cursor, cargo and delivery grading. Combat, rewards payload,
// escort cargo and map animation attach to these states later.
// ---------------------------------------------------------------------------

export type TransportSequenceKey =
    | 'nada'
    | 'commun'
    | 'common'
    | 'raro'
    | 'rare'
    | 'very_rare'
    | 'unique'
    | 'batalla'
    | `batalla_${string}`
    | `dialog_${string}`;

export type TransportCargoDefinition = {
    // The hold starts full; quantity is clamped to this value.
    maxQuantity: number;
};

export type TransportRewards = {
    perfect: number;
    good: number;
    bad: number;
};

export type TransportDialogueEffect = {
    gold?: number;
    cargo?: { integrity?: number; quantity?: number };
    items?: { itemId: string; quantity: number }[];
};

export type TransportDialogueChoice = {
    /** Optional stable key for progressive choice discovery flags. */
    id?: string;
    label: string;
    /** Optional custom level-1 discovery hint (auto-derived from effects if omitted). */
    hint?: string;
    /** Optional custom level-2 full breakdown (auto-derived from effects if omitted). */
    detail?: string;
    requires?: StoryCondition;
    disabledReason?: string;
    effects?: TransportDialogueEffect;
};

export type TransportDialogueLine = {
    speaker: string;
    text: string;
    portrait?: string;
    side?: 'left' | 'right';
    choices?: TransportDialogueChoice[];
};

export type TransportNpcDefinition = {
    id: string;
    name: string;
    hp: number;
    level?: number;
    jobId?: JobsId;
    equipment?: {
        hand?: ItemId;
        secondHand?: ItemId;
        armor?: ItemId;
        accessories?: ItemId[];
    };
    attack?: number;
    defence?: number;
    speed?: number;
};

export type TransportEventRequirement = {
    minPlayers?: number;
    item?: { itemId: ItemId; quantity: number };
};

export type TransportWaypointEvent = {
    requires?: TransportEventRequirement;
    cargo?: { integrity?: number; quantity?: number };
    gold?: number;
    items?: { itemId: ItemId; quantity: number }[];
    // Extra waypoints to move forward after this event.
    skip?: number;
    message?: string;
};

export type TransportMissionDefinition = {
    id: string;
    title: string;
    originPlaceId: string;
    destinationPlaceId: string;
    // Ordered intermediate waypoint ids. The player starts at the origin,
    // moves through these, and finishes at the destination.
    waypoints: string[];
    // Exactly one authored key per intermediate waypoint.
    sequence: TransportSequenceKey[];
    // Optional authored cargo/message effects keyed by waypoint id.
    events?: Record<string, TransportWaypointEvent>;
    // Optional marble-bag events registered at specific places when accepted.
    placeEvents?: TravelEventDefinition[];
    // Lines for dialog_<id> sequence keys.
    dialogues?: Record<string, TransportDialogueLine[]>;
    // What happens if the player flees: a generated one-shot battle at
    // the mission-defined place.
    reprisal?: {
        placeId: string;
        battle: GeneratedBattleSpec;
    };
    // How many player characters the mission expects.
    party?: { playerSlots: number };
    // Fixed mission NPCs and ephemeral escorts that travel with the party.
    npcs?: TransportNpcDefinition[];
    escorts?: number;
    cargo: TransportCargoDefinition;
    rewards: TransportRewards;
    // Items granted once, on a completed delivery.
    loot?: { itemId: string; quantity: number }[];
    // Gold paid when accepting.
    commission: number;
};

export type TransportMissionStatus = 'accepted' | 'running' | 'finished';

export type TransportCargoState = {
    integrity: number;
    quantity: number;
    maxQuantity: number;
};

export type TransportMissionInstance = {
    instanceId: string;
    missionId: string;
    status: TransportMissionStatus;
    acceptedSeq: number;
    acceptedDay: number;
    // Number of waypoints already resolved. When it reaches
    // waypoint count, the run is ready to deliver.
    cursor: number;
    cargo: TransportCargoState;
    // The terminal reason once finished.
    outcome?: 'delivered' | 'failed' | 'fled' | 'cancelled';
    grade?: TransportDeliveryGrade;
    rewardGold?: number;
    // Battle ids requested by the sequence, consumed by later layers.
    pendingBattleId?: string;
    pendingDialogueId?: string;
};

export type TransportDeliveryGrade = 'perfect' | 'good' | 'deficient' | 'failed';

export type TransportDelivery = {
    grade: TransportDeliveryGrade;
    completed: boolean;
    rewardGold: number;
    jobLevelUps?: string[];
};

export type TransportEvent =
    | { kind: 'battle'; id: string }
    | { kind: 'dialogue'; id: string };

export type AcceptTransportResult =
    | { ok: true; message: string; value: TransportMissionInstance }
    | { ok: false; message: string; reason?: string };

export type TransportEventContext = {
    partySize?: number;
    itemCount?: (itemId: string) => number;
};

export type TransportServiceDeps = {
    gold: () => number;
    guild?: () => Character[];
    addGold?: (amount: number) => void;
    addItem?: (itemId: string, quantity: number) => boolean;
    onAccepted?: (instance: TransportMissionInstance, definition: TransportMissionDefinition) => void;
    onFled?: (instance: TransportMissionInstance, definition: TransportMissionDefinition) => void;
    drawTravelEvent?: (tier: TravelBagTier, placeId?: string) => TravelEventDefinition | undefined;
    spendGold: (amount: number) => boolean;
    day: () => number;
};

export type SavedTransportInstance = {
    instanceId: string;
    missionId: string;
    acceptedSeq: number;
    acceptedDay: number;
    cursor: number;
    cargo: TransportCargoState;
};
