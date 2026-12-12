import { useMemo } from 'react';
import type { Character } from '@rpg';
import { PLACES_BY_ID, choiceSubtitleAtKnowledge, seasonNameForMonth, transportChoiceKey } from '@core';
import type { ChoiceKnowledgeLevel, Mission, WorldSession } from '@core';
import type {
    TransportDialogueChoice,
    TransportDialogueLine,
    TransportMissionDefinition,
    TransportMissionInstance,
} from '@core/missions/transport/types';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';
import { missionParagraphs } from './descriptionWrap';

export type ItemAmountView = {
    itemId: string;
    name: string;
    quantity: number;
};

export type RegularMissionDetailView = {
    kind: 'regular';
    mission: Mission;
    descriptionParagraphs: readonly string[];
    owned: boolean;
    acceptGate: { ok: boolean; reason?: string } | undefined;
    cancelable: boolean;
    requiredItems: readonly ItemAmountView[];
    rewards: readonly ItemAmountView[];
    rewardGold: number;
    expeditionMembers: number;
    placeName: string;
    outOfSeasonName: string | null;
    battleReadyHere: boolean;
};

export type ResolvedTransportChoice = {
    choice: TransportDialogueChoice;
    choiceKey: string;
    knowledge: ChoiceKnowledgeLevel;
    sub?: string;
    disabled: boolean;
};

export type ResolvedTransportDialogue = {
    id: string;
    lines: readonly {
        line: TransportDialogueLine;
        choices: readonly ResolvedTransportChoice[];
    }[];
};

export type TransportMissionDetailView = {
    kind: 'transport';
    mission: TransportMissionDefinition;
    instance: TransportMissionInstance | undefined;
    activeRun: TransportMissionInstance | undefined;
    currentPlaceId: PlaceId | undefined;
    canEnterHere: boolean;
    originName: string;
    destinationName: string;
    loot: readonly ItemAmountView[];
    playerGold: number;
    playerSlots: number;
    teamMembers: readonly Character[];
    pendingDialogue: ResolvedTransportDialogue | null;
};

export type MissionDetailView = RegularMissionDetailView | TransportMissionDetailView;

function placeNameOf(placeId: string): string {
    return isPlaceId(placeId) ? PLACES_BY_ID[placeId].name : placeId;
}

function itemNameOf(session: WorldSession, itemId: string): string {
    return session.itemTable.get(itemId)?.name ?? itemId;
}

/** Derives the complete read model for `/missions/:missionId` (regular or transport). */
export function missionDetailViewOf(
    session: WorldSession,
    missionId: string,
): MissionDetailView | undefined {
    const transport = session.transportMissionsList().find((entry) => entry.id === missionId);
    if (transport) {
        const instance = session.transportMissionInstance(transport.id);
        const run = session.activeTransportRun();
        const activeRun = run && run.missionId === transport.id ? run : undefined;
        const currentPlaceId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
        const rawLines = activeRun?.pendingDialogueId ?
            transport.dialogues?.[activeRun.pendingDialogueId] :
            undefined;
        const pendingDialogue: ResolvedTransportDialogue | null =
            activeRun?.pendingDialogueId && rawLines && rawLines.length > 0 ?
                {
                    id: activeRun.pendingDialogueId,
                    lines: rawLines.map((line, lineIndex) => ({
                        line,
                        choices: (line.choices ?? []).map((choice, choiceIndex) => {
                            const choiceKey = transportChoiceKey(
                                transport.id,
                                activeRun.pendingDialogueId!,
                                lineIndex,
                                choiceIndex,
                                choice.id,
                            );
                            const knowledge = session.choiceKnowledgeOf(choiceKey);
                            return {
                                choice,
                                choiceKey,
                                knowledge,
                                sub: choiceSubtitleAtKnowledge(
                                    choice,
                                    knowledge,
                                    (id) => itemNameOf(session, id),
                                ),
                                disabled: choice.requires ? !session.conditionHolds(choice.requires) : false,
                            };
                        }),
                    })),
                } :
                null;

        const ownedById = new Map<string, Character>();
        for (const character of session.team.getAll()) ownedById.set(character.id, character);
        for (const character of session.roster.all()) {
            if (!ownedById.has(character.id)) ownedById.set(character.id, character);
        }
        const teamMembers = Array.from(ownedById.values());

        return {
            kind: 'transport',
            mission: transport,
            instance,
            activeRun,
            currentPlaceId,
            canEnterHere: Boolean(instance && !activeRun && transport.originPlaceId === session.currentPlaceId),
            originName: placeNameOf(transport.originPlaceId),
            destinationName: placeNameOf(transport.destinationPlaceId),
            loot: (transport.loot ?? []).map((entry) => ({
                itemId: entry.itemId,
                name: itemNameOf(session, entry.itemId),
                quantity: entry.quantity,
            })),
            playerGold: session.team.gold,
            playerSlots: transport.party?.playerSlots ?? Math.max(1, teamMembers.length),
            teamMembers,
            pendingDialogue,
        };
    }

    const mission = session.missions.mission(missionId);
    if (!mission) return undefined;

    const details = mission.details;
    const owned = session.missions.runner(missionId) !== undefined;
    const acceptGate = owned ? undefined : session.missionAcceptGate(missionId);
    const required = details?.requiredItems ?? mission.requirements?.items ?? [];
    const rewards = details?.rewards ?? [];
    const currentMonth = session.calendar.monthIndex();
    const outOfSeason = Boolean(
        mission.availableMonths && mission.availableMonths.indexOf(currentMonth) === -1,
    );

    return {
        kind: 'regular',
        mission,
        descriptionParagraphs: missionParagraphs(details?.description ?? mission.description ?? ''),
        owned,
        acceptGate,
        cancelable: details?.cancelable !== false,
        requiredItems: required.map((entry) => ({
            itemId: entry.itemId,
            name: itemNameOf(session, entry.itemId),
            quantity: entry.quantity,
        })),
        rewards: rewards.map((entry) => ({
            itemId: entry.itemId,
            name: itemNameOf(session, entry.itemId),
            quantity: entry.quantity,
        })),
        rewardGold: details?.rewardGold ?? 0,
        expeditionMembers: details?.expedition?.members ?? 1,
        placeName: details?.placeId ? placeNameOf(details.placeId) : '—',
        outOfSeasonName: outOfSeason && mission.availableMonths ?
            seasonNameForMonth(mission.availableMonths[0]) :
            null,
        battleReadyHere: session.missionBattleReady(missionId, session.currentPlaceId),
    };
}

/** Reactive read model for a single mission detail screen. */
export function useMissionDetailView(
    session: WorldSession,
    missionId: string,
): MissionDetailView | undefined {
    const revision = useSessionRevision();
    return useMemo(
        () => missionDetailViewOf(session, missionId),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, missionId, revision],
    );
}
