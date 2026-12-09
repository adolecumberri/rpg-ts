import { useMemo } from 'react';
import type { Character } from '@rpg';
import {
    heldJobOf,
    jobById,
    jobLevelOf,
    jobUnlockState,
} from '@core';
import type { Job, JobsId, WorldSession } from '@core';
import { JOB_COMPARE_STATS } from '../../constants/stats';
import { OFFERED_JOBS } from '../../constants/team';
import { portraitUrlOfJob } from '../../constants/portraits';
import type { IconId } from '../../ui/icons/Icon';
import { useSessionRevision } from '../session';
import { resolveCharacter } from './useCharacterView';
import { jobSkillRowsFor } from './jobSkills';
import type { JobSkillLadderRow } from './jobSkills';

export type { JobSkillLadderRow };

export type JobCompareRowView = {
    key: string;
    label: string;
    icon: IconId;
    before: string;
    delta: number;
    after: string;
};

export type OfferedJobRow = {
    job: Job;
    portraitUrl: string;
    isCurrent: boolean;
    unlocked: boolean;
    reason?: string;
    level: number;
    compareRows: readonly JobCompareRowView[];
    skillRows: readonly JobSkillLadderRow[];
};

export type CharacterJobsView = {
    character: Character;
    characterName: string;
    heldJob: Job | undefined;
    heldJobLevel: number;
    offeredJobs: readonly OfferedJobRow[];
};

function compareRowsFor(character: Character, target: Job): JobCompareRowView[] {
    const current = heldJobOf(character);
    return JOB_COMPARE_STATS.map((entry) => {
        const oldBonus = current?.statBonuses[entry.key] ?? 0;
        const newBonus = target.statBonuses[entry.key] ?? 0;
        const before = character.getStat(entry.key);
        const after = before - oldBonus + newBonus;
        const fmt = (value: number) => `${entry.prefix ?? ''}${Math.round(value)}${entry.suffix ?? ''}`;
        return {
            key: String(entry.key),
            label: entry.label,
            icon: entry.icon,
            before: fmt(before),
            delta: Math.round(after - before),
            after: fmt(after),
        };
    });
}

export function characterJobsViewOf(
    session: WorldSession,
    characterId: string,
): CharacterJobsView | undefined {
    const character = resolveCharacter(session, characterId);
    if (!character) return undefined;

    const heldJob = heldJobOf(character);
    const offeredJobs: OfferedJobRow[] = OFFERED_JOBS
        .map((job) => {
            const unlock = jobUnlockState(
                character,
                job,
                (flag) => session.hasFlag(flag),
                (id) => jobById(id as JobsId)?.title ?? id,
            );
            return { job, unlock };
        })
        .filter(({ unlock }) => unlock.visible)
        .map(({ job, unlock }) => ({
            job,
            portraitUrl: portraitUrlOfJob(job.id),
            isCurrent: heldJob?.id === job.id,
            unlocked: unlock.ok,
            reason: unlock.reason || undefined,
            level: jobLevelOf(character, job.id),
            compareRows: compareRowsFor(character, job),
            skillRows: jobSkillRowsFor(session, character, job),
        }));

    return {
        character,
        characterName: character.name,
        heldJob,
        heldJobLevel: jobLevelOf(character),
        offeredJobs,
    };
}

/** Reactive read model for `/team/:characterId/jobs`. */
export function useCharacterJobsView(
    session: WorldSession,
    characterId: string,
): CharacterJobsView | undefined {
    const revision = useSessionRevision();
    return useMemo(
        () => characterJobsViewOf(session, characterId),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, characterId, revision],
    );
}
