import type { CSSProperties } from 'react';
import type { SkillScalingRow } from '@core';
import { richTagColorOf } from '../../constants/stats';
import { Typography } from '../../ui/typography/Typography';
import './Team.css';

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
                const highlightColor = richTagColorOf(row.tag) ?? 'var(--accent)';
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
