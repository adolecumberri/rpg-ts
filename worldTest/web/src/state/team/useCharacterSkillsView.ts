import { useMemo } from 'react';
import type { Character } from '@rpg';
import {
    ADVENTURER_JOB,
    JOBS_ID,
    definitionOf,
    enhanceableSkillsOf,
    heldJobOf,
    heldJobsOf,
    jobById,
    jobLevelOf,
    ownedJobSkills,
    pendingJobPicks,
    secondaryJobOf,
    skillRankOf,
    specForSkill,
} from '@core';
import type { Job, JobsId, SkillScalingRow, SkillSpec, WorldSession } from '@core';
import { PASSIVE_SLOT_COUNT } from '../../constants/team';
import { useSessionRevision } from '../session';
import { resolveCharacter } from './useCharacterView';

export type SkillEntryView = {
    baseId: string;
    spec: SkillSpec;
    level: number;
    maxLevel: number;
    canEnhance: boolean;
    scaling: readonly SkillScalingRow[];
};

export type PassiveSlotView = {
    index: number;
    skillId: string | null;
    name: string;
    description?: string;
};

export type PassiveCandidateView = {
    skillId: string;
    name: string;
    description: string;
    jobTitle: string;
};

export type CharacterSkillsView = {
    character: Character;
    characterName: string;
    heldJobTitle: string;
    heldJobLevel: number;
    secondaryJob: Job | undefined;
    primarySkills: readonly SkillEntryView[];
    secondarySkills: readonly SkillEntryView[];
    pickableSecondaryJobs: readonly Job[];
    passiveSlots: readonly PassiveSlotView[];
    passiveCandidates: readonly PassiveCandidateView[];
    pendingPicks: number;
};

export function characterSkillsViewOf(
    session: WorldSession,
    characterId: string,
): CharacterSkillsView | undefined {
    const character = resolveCharacter(session, characterId);
    if (!character) return undefined;

    const heldJob = heldJobOf(character);
    const secondaryJob = secondaryJobOf(character);
    const enhanceableIds = new Set(enhanceableSkillsOf(character).map((choice) => choice.skillId));

    const secondaryIds = secondaryJob ? ownedJobSkills(character, secondaryJob.id) : [];
    const primaryIds = session.availableSkillIds(character)
        .filter((id) => !secondaryIds.includes(id));

    const toEntries = (ids: string[]): SkillEntryView[] => ids
        .map((baseId) => {
            const spec = specForSkill(character, baseId);
            if (!spec) return null;
            const def = definitionOf(baseId);
            return {
                baseId,
                spec,
                level: skillRankOf(character, baseId),
                maxLevel: def?.maxLevel ?? 1,
                canEnhance: enhanceableIds.has(baseId),
                scaling: def?.scaling ?? [],
            };
        })
        .filter((entry): entry is SkillEntryView => entry !== null);

    const heldJobs = heldJobsOf(character)
        .map((id) => jobById(id as JobsId))
        .filter((job): job is Job => job !== undefined);

    const pickableSecondaryJobs: Job[] = heldJobs.filter((job) => job.id !== heldJob?.id);
    if (
        heldJob?.id !== JOBS_ID.ADVENTURER_JOB &&
        !pickableSecondaryJobs.some((job) => job.id === JOBS_ID.ADVENTURER_JOB)
    ) {
        pickableSecondaryJobs.unshift(ADVENTURER_JOB);
    }

    const passiveSlots: PassiveSlotView[] = Array.from({ length: PASSIVE_SLOT_COUNT }, (_, index) => {
        const skillId = character.passiveSlots?.[index] ?? null;
        const spec = skillId ? specForSkill(character, skillId) : undefined;
        return {
            index,
            skillId,
            name: spec?.name ?? skillId ?? 'Empty',
            description: spec?.description,
        };
    });

    const seenPassives = new Set<string>();
    const passiveCandidates: PassiveCandidateView[] = [];
    for (const job of heldJobs) {
        for (const skillId of ownedJobSkills(character, job.id)) {
            if (seenPassives.has(skillId)) continue;
            const spec = specForSkill(character, skillId);
            if (!spec || !spec.passive) continue;
            seenPassives.add(skillId);
            passiveCandidates.push({
                skillId,
                name: spec.name,
                description: spec.description,
                jobTitle: job.title,
            });
        }
    }

    return {
        character,
        characterName: character.name,
        heldJobTitle: heldJob?.title ?? 'Freelancer',
        heldJobLevel: jobLevelOf(character),
        secondaryJob,
        primarySkills: toEntries(primaryIds),
        secondarySkills: toEntries(secondaryIds),
        pickableSecondaryJobs,
        passiveSlots,
        passiveCandidates,
        pendingPicks: pendingJobPicks(character),
    };
}

/** Reactive read model for `/team/:characterId/skills`. */
export function useCharacterSkillsView(
    session: WorldSession,
    characterId: string,
): CharacterSkillsView | undefined {
    const revision = useSessionRevision();
    return useMemo(
        () => characterSkillsViewOf(session, characterId),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, characterId, revision],
    );
}
