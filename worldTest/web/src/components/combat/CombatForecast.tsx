import { kindKeyOf } from '../../state/combat';
import type { ForecastCombatant, ForecastTargetEntry } from '../../state/combat';
import { Bar } from '../../ui/bars';
import { Typography } from '../../ui/typography/Typography';

/** Compact matchup card designed for ActionBar slots 1 and 2 (`custom` cells). */
export function CombatForecastCard({
    combatant,
    enemy = false,
    indexLabel,
    onClick,
}: {
    combatant: ForecastCombatant;
    enemy?: boolean;
    indexLabel?: string;
    onClick?: () => void;
}) {
    const classes = [
        'cf-card',
        enemy && 'cf-card--enemy',
        onClick && 'cf-card--interactive',
    ].filter(Boolean).join(' ');

    const body = (
        <>
            <div className="cf-card-head">
                <span className="cf-card-dot" aria-hidden="true" />
                <Typography variant="label" color="text" truncate className="cf-card-name">
                    {combatant.name}
                </Typography>
                <Typography variant="caption" color="gold" className="cf-card-lvl">
                    {indexLabel ?? `Lv.${combatant.level}`}
                </Typography>
            </div>
            <div className="cf-card-gauges">
                <Bar
                    value={combatant.hp}
                    max={combatant.maxHp}
                    tone={enemy ? 'enemy-hp' : 'hp'}
                    size="lg"
                    label={`${combatant.hp}/${combatant.maxHp}`}
                />
                <Bar
                    value={combatant.mana}
                    max={combatant.maxMana}
                    tone="mana"
                    size="lg"
                    label={`${combatant.mana}/${combatant.maxMana}`}
                />
            </div>
        </>
    );

    if (onClick) {
        return (
            <button type="button" className={classes} onClick={onClick}>
                {body}
            </button>
        );
    }

    return <div className={classes}>{body}</div>;
}

/**
 * Pixel-bevel HIT forecast bar anchored to the bottom of the tactical arena.
 * Renders the iconic single-target gilded arrow bar for 1 target, or a compact
 * 2-column multi-target summary grid showing every target's HIT% + damage/heal
 * for multi-pick (`Double Strike`) and AoE / board-wipe skills.
 */
export function CombatForecast({
    entries,
    focusedTargetId,
    skillName,
    onFocusTarget,
}: {
    entries: readonly ForecastTargetEntry[];
    focusedTargetId?: string;
    skillName?: string;
    onFocusTarget?: (targetId: string) => void;
}) {
    if (entries.length === 0) return null;

    if (entries.length === 1) {
        const entry = entries[0];
        const { attack, hits } = entry;
        const clamped = Math.max(0, Math.min(100, Math.round(attack.hitRate)));
        const isMax = clamped >= 100;
        const effects = attack.effects && attack.effects.length > 0 ? attack.effects : undefined;
        const hasOutcome = attack.damage !== undefined || attack.heal !== undefined;
        if (!hasOutcome && !effects) return null;

        return (
            <div className={`cf-root${isMax ? ' cf-root--max' : ''}`}>
                <div className="cf-row">
                    <div className="cf-hit-badge">
                        <Typography variant="caption" color="gold" className="cf-hit-label">
                            HIT
                        </Typography>
                        <Typography variant="title" size="inherit" className="cf-hit-value cf-pop">
                            {clamped}%
                        </Typography>
                    </div>

                    <div className="cf-arrow-wrap" aria-hidden="true">
                        <div className="cf-arrow-shell">
                            <div className="cf-arrow-track">
                                <div className="cf-arrow-fill" style={{ width: `${clamped}%` }} />
                                <span className="cf-arrow-ticks" />
                            </div>
                        </div>
                    </div>

                    <div className="cf-outcome">
                        {attack.heal !== undefined ? (
                            <span className="cf-dmg cf-dmg--heal">
                                <Typography variant="title" size="inherit">
                                    +{attack.heal}{hits > 1 ? `×${hits}` : ''}
                                </Typography>
                                <Typography variant="caption" size="inherit" className="cf-dmg-unit">HP</Typography>
                            </span>
                        ) : attack.damage !== undefined ? (
                            <span className={`cf-dmg cf-dmg--${kindKeyOf(attack.kinds)}`}>
                                {attack.rawDamage !== undefined && hits === 1 ? (
                                    <Typography variant="caption" size="inherit" className="cf-dmg-raw">
                                        {attack.rawDamage}→
                                    </Typography>
                                ) : null}
                                <Typography variant="title" size="inherit">
                                    {attack.damage}{hits > 1 ? `×${hits}` : ''}
                                </Typography>
                                <Typography variant="caption" size="inherit" className="cf-dmg-unit">pts</Typography>
                            </span>
                        ) : (
                            <Typography variant="caption" color="accent">EFFECT</Typography>
                        )}
                    </div>
                </div>

                {effects ? (
                    <Typography variant="caption" color="muted" className="cf-effects">
                        {effects.join(' · ')}
                    </Typography>
                ) : null}
            </div>
        );
    }

    const totalDamage = entries.reduce((sum, entry) => sum + (entry.attack.damage ?? 0) * entry.hits, 0);
    const totalHeal = entries.reduce((sum, entry) => sum + (entry.attack.heal ?? 0) * entry.hits, 0);
    const sharedEffects = entries[0]?.attack.effects?.length ? entries[0].attack.effects : undefined;
    const totalSummary = totalHeal > 0 ?
        `TOTAL +${Math.round(totalHeal)} HP` :
        totalDamage > 0 ?
            `TOTAL ${Math.round(totalDamage)} pts` :
            'ALL AFFECTED';

    return (
        <div className="cf-root cf-multi">
            <div className="cf-multi-head">
                <Typography variant="caption" color="accent" truncate>
                    {skillName ? `${skillName} · ` : ''}{entries.length} TARGETS
                </Typography>
                <Typography variant="caption" color="gold" className="cf-multi-total">
                    {totalSummary}
                </Typography>
            </div>

            <div className="cf-multi-grid">
                {entries.map((entry) => {
                    const clamped = Math.max(0, Math.min(100, Math.round(entry.attack.hitRate)));
                    const isFocused = entry.targetId === focusedTargetId;
                    const outcomeClass = entry.attack.heal !== undefined ?
                        'cf-dmg--heal' :
                        `cf-dmg--${kindKeyOf(entry.attack.kinds)}`;
                    const outcomeText = entry.attack.heal !== undefined ?
                        `+${entry.attack.heal}${entry.hits > 1 ? `×${entry.hits}` : ''}` :
                        entry.attack.damage !== undefined ?
                            `${entry.attack.damage}${entry.hits > 1 ? `×${entry.hits}` : ''}` :
                            'FX';
                    return (
                        <button
                            key={entry.targetId}
                            type="button"
                            className={`cf-multi-item${isFocused ? ' cf-multi-item--focused' : ''}`}
                            onClick={() => onFocusTarget?.(entry.targetId)}
                        >
                            <Typography variant="caption" color="text" truncate className="cf-multi-name">
                                {entry.targetName}
                            </Typography>
                            <Typography variant="caption" color="gold" className="cf-multi-hit">
                                {clamped}%
                            </Typography>
                            <span className={`cf-multi-val ${outcomeClass}`}>
                                <Typography variant="label" size="inherit">
                                    {outcomeText}
                                </Typography>
                            </span>
                        </button>
                    );
                })}
            </div>

            {sharedEffects ? (
                <Typography variant="caption" color="muted" truncate className="cf-effects">
                    {sharedEffects.join(' · ')}
                </Typography>
            ) : null}
        </div>
    );
}
