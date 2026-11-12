import { Character } from '../src';
import { Job, jobUnlockState } from '../worldTest/core/jobs';

function job(unlock?: Job['unlock']): Job {
    return new Job('target', 'Target Job', ['sword'], {}, false, undefined, undefined, unlock);
}

function characterWithSoldier(level: number): Character {
    const character = new Character({ id: 'hero' });
    character.jobId = 'soldier';
    character.heldJobs = ['soldier'];
    character.jobProgress = {
        soldier: {
            xp: (level - 1) * 100,
            skillLevels: {},
            mastered: level >= 7,
            pendingPicks: 0,
        },
    };
    return character;
}

describe('jobUnlockState', () => {
    it('keeps a job with no unlock requirements available', () => {
        const state = jobUnlockState(characterWithSoldier(1), job(), () => false);
        expect(state).toMatchObject({ visible: true, ok: true, requirementText: 'No requirement' });
    });

    it('hides an unknown job behind its discovery flag', () => {
        const unknown = job({ knownBy: 'pirate_known' });
        expect(jobUnlockState(characterWithSoldier(1), unknown, () => false).visible).toBe(false);
        expect(jobUnlockState(characterWithSoldier(1), unknown, () => true).visible).toBe(true);
    });

    it('reports an already-held job without re-checking requirements', () => {
        const character = characterWithSoldier(1);
        character.heldJobs = ['target'];
        const state = jobUnlockState(character, job({
            requirements: [{ kind: 'jobLevel', jobId: 'soldier', level: 2 }],
        }), () => true);
        expect(state.ok).toBe(true);
        expect(state.requirementText).toBe('Already held');
    });

    it('refuses a job level requirement the character has not reached', () => {
        const locked = job({ requirements: [{ kind: 'jobLevel', jobId: 'soldier', level: 2 }] });
        const state = jobUnlockState(characterWithSoldier(1), locked, () => true, () => 'Soldier');
        expect(state.ok).toBe(false);
        expect(state.reason).toContain('Soldier');
    });

    it('accepts the same requirement once the job level is reached', () => {
        const state = jobUnlockState(characterWithSoldier(2), job({
            requirements: [{ kind: 'jobLevel', jobId: 'soldier', level: 2 }],
        }), () => true, () => 'Soldier');
        expect(state.ok).toBe(true);
        expect(state.reason).toBe('');
    });

    it('refuses an unmastered job requirement', () => {
        const state = jobUnlockState(characterWithSoldier(6), job({
            requirements: [{ kind: 'jobMastered', jobId: 'soldier' }],
        }), () => true, () => 'Soldier');
        expect(state.ok).toBe(false);
    });
});
