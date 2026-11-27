import type { Character } from '@rpg';
import { heldJobOf, jobLevelOf, pendingJobPicks } from '@core';
import { TeamGear, TeamPortrait } from './TeamCharacterParts';

/**
 * One squad card: the character's portrait (the story picture, framed like
 * the data panel's portrait) on the left and, on the right, the identity
 * column — name, job + job level, character level. Purely presentational:
 * the page owns the selection. A gold ↑ badge on the card corner marks a
 * pending job level up (an enhancement pick waiting for the player).
 */
export function TeamCard({
    character,
    selected = false,
    onClick,
}: {
    character: Character;
    selected?: boolean;
    onClick?: () => void;
}) {
    const job = heldJobOf(character);
    const jobLine = job ? `${job.title} · Lv ${jobLevelOf(character, job.id)}` : 'The Player';
    const pending = pendingJobPicks(character) > 0;
    const experience = character.experience;

    return (
        <button
            type="button"
            className={`team-card${selected ? ' is-selected' : ''}`}
            onClick={onClick}
        >
            {pending ? <span className="team-card-badge" title="Level up available">↑</span> : null}
            <TeamPortrait character={character} imgClassName="team-card-portrait" />
            <div className="team-data-identity">
                <div style={{ display: 'flex', gap: '8px' }}>
                    <span className="team-data-lv" >Lv. {experience.level}</span>

                </div>

                <span style={{ color: 'var(--muted)', marginBottom: 'var(--s2)' }}>
                    <div style={{ position: 'absolute' }}>
                        {jobLine}
                    </div>

                </span>

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                }}>
                    <div style={{ minWidth: '60px' }}>
                        <span className="team-data-hp">HP. </span>{' '}
                        {Math.round(character.getStat('hp'))}/{Math.round(character.getStat('totalHp'))}
                    </div>

                </div>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                }}>
                    <div style={{ minWidth: '60px' }}>
                        <span className="team-data-mp">MP</span>{' '}
                        {Math.round(character.stats.mana ?? 0)}/{Math.round(character.stats.totalMana ?? 0)}
                    </div>

                </div>


            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
                <TeamGear character={character} />
            </div>
        </button>
    );
}
