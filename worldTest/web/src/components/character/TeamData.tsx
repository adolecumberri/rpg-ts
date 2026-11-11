import type { Character } from '@rpg';
import { heldJobOf, jobXpInLevelOf } from '@core';
import { TeamGear, TeamPortrait } from './TeamCharacterParts';
import { StatBar } from '../chrome/StatBar';
import { StatsColumn } from './StatsColumn';
import type { StatRow } from './StatsColumn';
import { STAT_CATALOG } from '../../game/statCatalog';

/**
 * The selected character's data panel: the name overlaid on a
 * borderless portrait, Lv/job/HP/XP to its right, and the attribute
 * list as icon + name + number lines — the number gets a fixed width
 * (--s5) and the name takes the rest, right-aligned against it. Pure
 * presentation; the page owns the selection and the bar below.
 */
export function TeamData({ character }: { character: Character }) {
    const job = heldJobOf(character);
    const jobLine = job ? job.title : 'The Player';
    const experience = character.experience;
    // The character's totals as stats rows (the shared catalog order).
    const rows: StatRow[] = STAT_CATALOG.map((entry) => ({
        icon: entry.icon,
        label: entry.label,
        value: `${entry.prefix ?? ''}${Math.round(character.getStat(entry.key))}${entry.suffix ?? ''}`,
    }));

    return (
        <>
            <div className="team-data-head">
                <div className="team-data-portrait-wrap">
                    <TeamPortrait character={character} />
                </div>
                <div className="team-data-identity">
                    <span style={{ color: 'var(--muted)', marginBottom: 'var(--s2)' }}>
                        <div style={{ position: 'absolute' }}>
                            {jobLine}
                        </div>
                        <StatBar
                            // value={experience.currentXp}
                            value={jobXpInLevelOf(character)}
                            max={100}
                            type="xp"
                            width={100}
                            height={8}
                        />

                    </span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <span className="team-data-lv" >Lv. {experience.level}</span>
                        <div>
                            <div style={{ position: 'absolute' }}>
                                <span className="team-data-lv" style={{ color: '#e86020' }} >EXP. </span>{experience.currentXp}
                            </div>
                            <StatBar
                                // value={experience.currentXp}
                                value={jobXpInLevelOf(character)}
                                max={100}
                                type="xp"
                                width={68}
                                height={8}
                            />
                        </div>
                    </div>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                    }}>
                        <div style={{ minWidth: '60px' }}>
                            <span className="team-data-hp">HP. </span>{' '}
                            {Math.round(character.getStat('hp'))}/{Math.round(character.getStat('totalHp'))}
                        </div>
                        <StatBar
                            value={Math.round(character.getStat('hp'))}
                            max={Math.round(character.getStat('totalHp'))}
                            type="hp"
                            width={80}
                            height={5}
                        />
                    </div>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                    }}>
                        <div style={{ minWidth: '60px' }}>
                            <span className="team-data-mp">MP</span>{' '}
                            {Math.round(character.stats.mana ?? 0)}/{Math.round(character.stats.totalMana ?? 0)}
                        </div>
                        <StatBar
                            value={Math.round(character.stats.mana ?? 0)}
                            max={Math.round(character.stats.totalMana ?? 0)}
                            type="mana"
                            width={80}
                            height={5}
                        />
                    </div>
                </div>
            </div>
            <div className="team-data-split">
                <StatsColumn rows={rows} />
                <div className="team-data-side">
                    <div className="team-data-block">
                        <div className="team-data-block-title">Equipment</div>
                        <TeamGear character={character} showNames />
                    </div>
                </div>
            </div>
        </>
    );
}
