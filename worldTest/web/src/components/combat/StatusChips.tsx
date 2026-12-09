import type { Character } from '@rpg';
import { statusModifierSummary } from '@core';
import { COMBAT_STATUS_CHIPS_MAX } from '../../constants/combat';
import { Typography } from '../../ui/typography/Typography';

export type StatusTipPayload = {
    text: string;
    anchor: Element;
};

/** Live status chips rendered above an arena combatant (buffs green, debuffs red). */
export function StatusChips({
    character,
    onTip,
}: {
    character: Character;
    onTip?: (tip: StatusTipPayload | null) => void;
}) {
    const chips = Array.from(character.statusManager.statuses.values())
        .filter((status) => !status.definition.auraSource)
        .slice(0, COMBAT_STATUS_CHIPS_MAX);

    if (chips.length === 0) return null;

    return (
        <div className="combat-status-chips">
            {chips.map((status) => {
                const definition = status.definition;
                const buff = definition.polarity !== 'negative';
                const turns = definition.duration.type === 'TEMPORAL' ?
                    definition.duration.value :
                    undefined;
                const parts = statusModifierSummary(definition);
                const tip = parts.length > 0 ?
                    parts.join(' · ') :
                    definition.description ?? definition.name;

                return (
                    <span
                        key={status.id}
                        className={`combat-status-chip${buff ? ' combat-status-chip--buff' : ' combat-status-chip--debuff'}`}
                        onMouseEnter={(event) => onTip?.({ text: tip, anchor: event.currentTarget })}
                        onMouseLeave={() => onTip?.(null)}
                    >
                        <Typography variant="caption" size="inherit" className="combat-status-letter">
                            {definition.name.charAt(0).toUpperCase()}
                        </Typography>
                        {turns !== undefined ? (
                            <Typography variant="caption" size="inherit" className="combat-status-turns">
                                {turns}
                            </Typography>
                        ) : null}
                    </span>
                );
            })}
        </div>
    );
}
