import type { CSSProperties } from 'react';
import type { SkillScalingRow } from '@core';
import { COMBAT_DAMAGE_COLOR_VAR } from '../../constants/combat';
import { Typography } from '../../ui/typography/Typography';
import './Team.css';

const SCALING_TAG_COLOR: Readonly<Record<string, string>> = {
    ...COMBAT_DAMAGE_COLOR_VAR,
    magical: COMBAT_DAMAGE_COLOR_VAR.arcane,
    impact: 'var(--def-impact)',
    gold: 'var(--def-gold)',
    hp: 'var(--def-hp)',
    mana: 'var(--def-mana)',
    armor: 'var(--def-armor)',
    mr: 'var(--def-mr)',
    speed: 'var(--def-speed)',
};

/**
 * LoL-style rank progression readout: displays each scaling stat's values across
 * ranks separated by `/` with the skill's current rank highlighted.
 */
export function SkillScalingList({
    rows,
    level,
}: {
    rows: readonly SkillScalingRow[];
    level: number;
}) {
    if (rows.length === 0) return null;
    const activeIndex = Math.max(0, level - 1);

    return (
        <div className="skill-scaling-list">
            {rows.map((row) => {
                const highlightColor = row.tag ?
                    (SCALING_TAG_COLOR[row.tag] ?? 'var(--accent)') :
                    'var(--accent)';
                return (
                    <div key={row.label} className="skill-scaling-row">
                        <Typography variant="caption" color="muted" className="skill-scaling-label">
                            {row.label}
                        </Typography>
                        <div className="skill-scaling-values">
                            {row.values.map((val, index) => {
                                const isActive = index === activeIndex;
                                const activeStyle = isActive ?
                                    ({ '--typo-color': highlightColor } as CSSProperties) :
                                    undefined;
                                return (
                                    <span key={`${row.label}-${index}`} className="skill-scaling-entry">
                                        {index > 0 ? (
                                            <Typography variant="caption" color="muted" className="skill-scaling-sep">
                                                /
                                            </Typography>
                                        ) : null}
                                        <span
                                            className={`skill-scaling-step${
                                                isActive ? ' skill-scaling-step--active' : ''
                                            }`}
                                        >
                                            <Typography
                                                variant={isActive ? 'value' : 'caption'}
                                                color={isActive ? undefined : 'muted'}
                                                style={activeStyle}
                                            >
                                                {val}
                                            </Typography>
                                        </span>
                                    </span>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
