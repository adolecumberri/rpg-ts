import { useMemo } from 'react';
import type { Character, TeamPosition } from '@rpg';
import { ADVENTURER_JOB, heldJobOf, jobLevelOf, pendingJobPicks } from '@core';
import type { WorldSession } from '@core';
import { resolveSpriteRole } from '../../assets/sprites';
import type { SpriteRole } from '../../assets/sprites';
import { portraitIdOf, portraitUrl } from '../../constants/portraits';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { useSessionRevision } from '../session';

export type RosterMemberView = {
    id: string;
    name: string;
    portraitUrl: string;
    spriteRole: SpriteRole;
    level: number;
    jobTitle: string;
    jobLevel: number;
    hp: number;
    totalHp: number;
    mana: number;
    totalMana: number;
    attack: number;
    magic: number;
    defence: number;
    magicDefence: number;
    speed: number;
    position: TeamPosition;
    active: boolean;
    pendingPicks: number;
    fainted: boolean;
};

export type TeamView = {
    placeId: PlaceId | undefined;
    gold: number;
    /** Unified party roster (all owned units, active order first). */
    members: readonly RosterMemberView[];
    activeMembers: readonly RosterMemberView[];
    benchMembers: readonly RosterMemberView[];
    canDeactivate: boolean;
};

/** Canonical fallback job title for characters without a held job. */
export const DEFAULT_JOB_TITLE = ADVENTURER_JOB.title;

/** Canonical Character -> RosterMemberView mapper shared by /team and Party Select. */
export function rosterMemberViewOf(
    character: Character,
    active = true,
    fallbackTitle = DEFAULT_JOB_TITLE,
): RosterMemberView {
    const job = heldJobOf(character);
    return {
        id: character.id,
        name: character.name,
        portraitUrl: portraitUrl(portraitIdOf(character)),
        spriteRole: resolveSpriteRole(character),
        level: character.experience.level,
        jobTitle: job?.title ?? fallbackTitle,
        jobLevel: jobLevelOf(character),
        hp: Math.round(character.stats.hp),
        totalHp: Math.round(character.stats.totalHp),
        mana: Math.round(character.stats.mana),
        totalMana: Math.round(character.stats.totalMana),
        attack: Math.round(character.getStat('attack')),
        magic: Math.round(character.getStat('magic')),
        defence: Math.round(character.getStat('defence')),
        magicDefence: Math.round(character.getStat('magicDefence')),
        speed: Math.round(character.getStat('speed')),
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
    const activeMembers = activeCharacters.map((character) => rosterMemberViewOf(character, true));
    const benchMembers = benchCharacters.map((character) => rosterMemberViewOf(character, false));

    return {
        placeId,
        gold: session.team.gold,
        members: [...activeMembers, ...benchMembers],
        activeMembers,
        benchMembers,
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
