import { Team } from '../../../src';
import { characterGenerator } from './characterGenerator';
import type { CharacterGeneratorConfig } from './characterGenerator';

export type TeamMemberSpec = CharacterGeneratorConfig;

/**
 * Build a basic team from character build specs. The detailed build
 * (jobs, secondary job skills, skill levels, passives, loadout) is the
 * character generator's job; this wrapper only owns the Team container.
 */
export function generateTeam(
    members: TeamMemberSpec[],
    id = 'generated_team',
): Team {
    return new Team({
        id,
        members: members.map((member) => characterGenerator(member)),
    });
}
