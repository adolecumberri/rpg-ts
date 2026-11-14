import { generateTeam } from '../worldTest/core/generators/teamGenerator';
import { characterGenerator } from '../worldTest/core/generators/characterGenerator';
import { SOLDIER_JOB, ARCHER_JOB } from '../worldTest/core/constants/jobs';
import { jobLevelOf, jobProgressOf } from '../worldTest/core/jobs/progression';

describe('character build generator', () => {
    it('builds jobs, secondary skills, levels, passives and loadout', () => {
        const character = characterGenerator({
            id: 'captain',
            job: SOLDIER_JOB,
            level: 5,
            jobLevel: 3,
            jobSkillLevels: { soldier_slash: 2 },
            secondaryJobId: ARCHER_JOB.id,
            secondaryJobLevel: 2,
            secondaryJobSkillLevels: { archer_shot: 3 },
            passiveSlots: ['captain_discipline', null],
            loadout: [{ hole: 0, itemId: 'sword' }],
        });

        expect(character.jobId).toBe(SOLDIER_JOB.id);
        expect(character.secondaryJobId).toBe(ARCHER_JOB.id);
        expect(character.heldJobs).toEqual([SOLDIER_JOB.id, ARCHER_JOB.id]);
        expect(jobLevelOf(character, SOLDIER_JOB.id)).toBe(3);
        expect(jobLevelOf(character, ARCHER_JOB.id)).toBe(2);
        expect(jobProgressOf(character, SOLDIER_JOB.id).skillLevels).toEqual({ soldier_slash: 2 });
        expect(jobProgressOf(character, ARCHER_JOB.id).skillLevels).toEqual({ archer_shot: 3 });
        expect(character.passiveSlots).toEqual(['captain_discipline', null]);
        expect(character.experience.level).toBe(5);
    });
});

describe('team generator', () => {
    it('assembles a team from detailed character specs', () => {
        const team = generateTeam([
            { id: 'a', job: SOLDIER_JOB, level: 2 },
            { id: 'b', job: ARCHER_JOB, level: 3 },
        ]);
        expect(team.count()).toBe(2);
        expect(team.getCharacter('a')?.jobId).toBe(SOLDIER_JOB.id);
        expect(team.getCharacter('b')?.jobId).toBe(ARCHER_JOB.id);
    });
});
