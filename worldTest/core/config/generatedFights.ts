import type { FightDefinition } from '../combat/fightTypes';

const generated = new Map<string, FightDefinition>();

export function registerGeneratedFight(fight: FightDefinition): FightDefinition {
    generated.set(fight.id, fight);
    return fight;
}

export function resolveFight(fightId: string): FightDefinition | undefined {
    return generated.get(fightId);
}
