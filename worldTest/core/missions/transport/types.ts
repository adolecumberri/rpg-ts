import type { Character, TeamPosition } from '../../../../src';
import type { StoryCondition } from '../../story';
import type { GeneratedBattleSpec } from '../../generators/battleGenerator';
import type { FightId } from '../../config/fights';
import type { ItemId } from '../../constants/items';
import type { PlaceId } from '../../constants/placeIds';
import type { PortraitId } from '../../constants/portraits';
import type { FlagId } from '../../constants/storyFlags';
import type { WaypointId } from '../../constants/waypointIds';
import type { JobsId } from '../../types/jobs';
import type { Level } from '../../types/level';
import type { TravelBagTier } from './encounterBag';
import type { TravelEventDefinition } from './events';

// ---------------------------------------------------------------------------
// Transport mission definitions and run state.
//
// This is the engine skeleton: accepted instances, FIFO origin triggers,
// waypoint cursor, cargo and delivery grading. Combat, rewards payload,
// escort cargo and map animation attach to these states later.
// ---------------------------------------------------------------------------

/** Sequence keys that draw from a travel marble bag (includes legacy Spanish aliases). */
export type TransportSequenceBagKey = TravelBagTier | 'commun' | 'raro';

/** Sequence key that triggers a registered story/road fight. */
export type TransportSequenceBattleKey = `batalla_${FightId}`;

/** Sequence key that triggers one of the mission's authored dialogues. */
export type TransportSequenceDialogueKey<DialogueId extends string = string> =
    `dialog_${DialogueId}`;

export type TransportSequenceKey<DialogueId extends string = string> =
    | 'nada'
    | TransportSequenceBagKey
    | TransportSequenceBattleKey
    | TransportSequenceDialogueKey<DialogueId>;

export type TransportItemGrant = {
    itemId: ItemId;
    quantity: number;
};

export type TransportCargoDelta = {
    integrity?: number;
    quantity?: number;
};

export type DialogueSide = 'left' | 'right';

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
    cargo?: TransportCargoDelta;
    items?: TransportItemGrant[];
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
    portrait?: PortraitId;
    side?: DialogueSide;
    choices?: TransportDialogueChoice[];
};

type TransportNpcBase = {
    id: string;
    name: string;
    level?: Level;
    portrait?: PortraitId;
    /** Explicit formation row override (defaults to job's resolved row for NPCs, 'back' for escorts). */
    position?: TeamPosition;
    equipment?: {
        hand?: ItemId;
        secondHand?: ItemId;
        armor?: ItemId;
        accessories?: ItemId[];
    };
};

export type TransportJobNpcDefinition = TransportNpcBase & {
    jobId: JobsId;
    hp?: number;
};

export type TransportCustomNpcDefinition = TransportNpcBase & {
    jobId?: undefined;
    hp: number;
    attack?: number;
    magic?: number;
    defence?: number;
    magicDefence?: number;
    speed?: number;
};

export type TransportNpcDefinition = TransportJobNpcDefinition | TransportCustomNpcDefinition;

/** Authored escorted VIP unit that travels with the caravan (defaults to the back row). */
export type TransportEscortDefinition = TransportNpcDefinition;

export type TransportEventRequirement = {
    minPlayers?: number;
    item?: TransportItemGrant;
};

export type TransportWaypointEvent = {
    requires?: TransportEventRequirement;
    cargo?: TransportCargoDelta;
    gold?: number;
    items?: TransportItemGrant[];
    // Extra waypoints to move forward after this event.
    skip?: number;
    message?: string;
};

export type TransportMissionDefinition<DialogueId extends string = string> = {
    id: string;
    title: string;
    // Conceptual mission level (1..100): anchors road encounters, reprisals,
    // default crew levels, and dynamic completion XP. Defaults to 1.
    level?: Level;
    // Boards that offer this mission (defaults to `[originPlaceId]`).
    availableAt?: PlaceId[];
    // Story flags that must exist before this mission is offered.
    requiredFlags?: FlagId[];
    // Story flags that permanently hide/retire this mission (e.g. Phase 2 cancellation).
    forbiddenFlags?: FlagId[];
    // Story flags set on successful delivery (unlocks follow-ups, emitters, core progress).
    completionFlags?: FlagId[];
    // One-time by default; repeatable missions stay available after completion.
    repeatable?: boolean;
    // When true, a completed repeatable mission reopens on the next calendar month.
    monthly?: boolean;
    originPlaceId: PlaceId;
    destinationPlaceId: PlaceId;
    // Ordered intermediate waypoint ids. The player starts at the origin,
    // moves through these, and finishes at the destination.
    waypoints: WaypointId[];
    // Exactly one authored key per intermediate waypoint.
    sequence: TransportSequenceKey<DialogueId>[];
    // Optional authored cargo/message effects keyed by waypoint id.
    events?: Partial<Record<WaypointId, TransportWaypointEvent>>;
    // Optional marble-bag events registered at specific places when accepted.
    placeEvents?: TravelEventDefinition[];
    // Lines for dialog_<id> sequence keys.
    dialogues?: Record<DialogueId, TransportDialogueLine[]>;
    // What happens if the player flees: a generated one-shot battle at
    // the mission-defined place.
    reprisal?: {
        placeId: PlaceId;
        battle: GeneratedBattleSpec;
    };
    // How many player characters the mission expects.
    party?: { playerSlots: number };
    // Fixed mission NPCs and authored escorted VIPs that travel with the party.
    npcs?: TransportNpcDefinition[];
    escorts?: TransportEscortDefinition[];
    cargo: TransportCargoDefinition;
    rewards: TransportRewards;
    // Items granted once, on a completed delivery.
    loot?: TransportItemGrant[];
    // Gold paid when accepting.
    commission: number;
};

/**
 * Authoring helper that enforces every `dialog_<id>` entry in `sequence` has a
 * matching entry in `dialogues`, then widens cleanly to `TransportMissionDefinition`.
 */
export function defineTransportMission<DialogueId extends string = never>(
    definition: TransportMissionDefinition<DialogueId>,
): TransportMissionDefinition {
    return definition as TransportMissionDefinition;
}

export type TransportMissionStatus = 'accepted' | 'running' | 'finished';

export type TransportOutcome = 'delivered' | 'failed' | 'fled' | 'cancelled';

export type TransportCancelOutcome = Exclude<TransportOutcome, 'delivered'>;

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
    outcome?: TransportOutcome;
    grade?: TransportDeliveryGrade;
    rewardGold?: number;
    // Battle/dialogue ids requested by the sequence, consumed by later layers.
    pendingBattleId?: FightId;
    pendingDialogueId?: string;
};

export type TransportDeliveryGrade = 'perfect' | 'good' | 'deficient' | 'failed';

export type TransportDelivery = {
    grade: TransportDeliveryGrade;
    completed: boolean;
    rewardGold: number;
    jobLevelUps?: string[];
    xpRows?: { name: string; gained: number; levels: number }[];
};

export type TransportEvent =
    | { kind: 'battle'; id: FightId }
    | { kind: 'dialogue'; id: string };

/** Structured road event payload returned by `advance()` so the UI can pause and display it clearly. */
export type TransportStepOutcome = {
    kind: 'battle' | 'treasure' | 'hazard' | 'event';
    title: string;
    message?: string;
    rarity?: TravelBagTier;
    fightId?: FightId;
    gold?: number;
    cargo?: TransportCargoDelta;
    items?: TransportItemGrant[];
};

export type AcceptTransportFailureReason =
    | 'unknown_mission'
    | 'already_accepted'
    | 'already_completed'
    | 'locked'
    | 'monthly_cooldown'
    | 'insufficient_gold'
    | 'payment_failed';

export type AcceptTransportResult =
    | { ok: true; message: string; value: TransportMissionInstance }
    | { ok: false; message: string; reason: AcceptTransportFailureReason };

export type TransportEventContext = {
    partySize?: number;
    itemCount?: (itemId: ItemId) => number;
};

export type TransportServiceDeps = {
    gold: () => number;
    guild?: () => Character[];
    hasFlag?: (flag: FlagId) => boolean;
    addGold?: (amount: number) => void;
    addItem?: (itemId: ItemId, quantity: number) => boolean;
    onAccepted?: (instance: TransportMissionInstance, definition: TransportMissionDefinition) => void;
    onCompleted?: (instance: TransportMissionInstance, definition: TransportMissionDefinition) => void;
    onFled?: (instance: TransportMissionInstance, definition: TransportMissionDefinition) => void;
    drawTravelEvent?: (tier: TravelBagTier, placeId?: PlaceId) => TravelEventDefinition | undefined;
    spendGold: (amount: number) => boolean;
    day: () => number;
    /** Monotonic month index (e.g. year * 12 + monthIndex) for monthly recurrence. */
    month?: () => number;
};

export type SavedTransportCompletion = {
    missionId: string;
    lastMonth?: number;
};

export type SavedTransportInstance = {
    instanceId: string;
    missionId: string;
    acceptedSeq: number;
    acceptedDay: number;
    cursor: number;
    cargo: TransportCargoState;
};
