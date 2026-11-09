

type CoreEvents =
    | 'attack'
    | 'defence'
    | 'battle'
    | 'die'
    | 'revive'
    | 'turn'
    | 'turn_start'
    | 'receive_damage';

type EventMoment = `before_${CoreEvents}` | `after_${CoreEvents}` | `on_${CoreEvents}` | (string & {});


export type {
    CoreEvents,
    EventMoment,
};
