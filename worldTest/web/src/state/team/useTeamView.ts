import { useMemo } from 'react';
import type { Character, TeamPosition } from '@rpg';
import { heldJobOf, jobLevelOf, pendingJobPicks } from '@core';
import type { WorldSession } from '@core';
import { portraitIdOf, portraitUrl } from '../../constants/portraits';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';

export type RosterMemberView = {
    id: string;
    name: string;
    portraitUrl: string;
    level: number;
    jobTitle: string;
    jobLevel: number;
    hp: number;
    totalHp: number;
    mana: number;
    totalMana: number;
    position: TeamPosition;
    active: boolean;
    pendingPicks: number;
    fainted: boolean;
};

export type TeamView = {
    placeId: PlaceId | undefined;
    gold: number;
    activeMembers: readonly RosterMemberView[];
    benchMembers: readonly RosterMemberView[];
    canDeactivate: boolean;
};

function memberViewOf(character: Character, active: boolean): RosterMemberView {
    const job = heldJobOf(character);
    return {
        id: character.id,
        name: character.name,
        portraitUrl: portraitUrl(portraitIdOf(character)),
        level: character.experience.level,
        jobTitle: job?.title ?? 'Freelancer',
        jobLevel: jobLevelOf(character),
        hp: Math.round(character.stats.hp),
        totalHp: Math.round(character.stats.totalHp),
        mana: Math.round(character.stats.mana),
        totalMana: Math.round(character.stats.totalMana),
        position: character.position,
        active,
        pendingPicks: pendingJobPicks(character),
        fainted: character.stats.hp <= 0 || character.stats.isAlive <= 0,
    };
}

export function teamViewOf(session: WorldSession): TeamView {
    const placeId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
    const activeIds = new Set(session.roster.activeIds());
    const activeCharacters = session.roster.activeCharacters();
    const benchCharacters = session.roster.all().filter((character) => !activeIds.has(character.id));

    return {
        placeId,
        gold: session.team.gold,
        activeMembers: activeCharacters.map((character) => memberViewOf(character, true)),
        benchMembers: benchCharacters.map((character) => memberViewOf(character, false)),
        canDeactivate: activeCharacters.length > 1,
    };
}

/** Reactive read model for `/team`. */
export function useTeamView(session: WorldSession): TeamView {
    const revision = useSessionRevision();
    return useMemo(
        () => teamViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}
