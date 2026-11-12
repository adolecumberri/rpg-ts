

type CoreEvents =
    | 'attack'
    | 'defence'
    | 'battle'
    | 'die'
    | 'revive'
    | 'turn'
    | 'turn_start'
    | 'receive_damage';

/**
 * Closed set of status moments: the three prefixed core moments plus
 * the impact pipeline's own moment. Game code may extend the set here
 * when it adds a real trigger; the type deliberately has no string
 * escape hatch so a typo cannot silently produce a status that never
 * fires.
 */
type EventMoment =
    | `before_${CoreEvents}`
    | `after_${CoreEvents}`
    | `on_${CoreEvents}`
    | 'impact_hit';


export type {
    CoreEvents,
    EventMoment,
};
