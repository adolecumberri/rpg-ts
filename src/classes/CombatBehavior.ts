import { ATTACK_TYPE, DEFENCE_TYPE } from '../constants/combat.constants';
import type { Character } from './Character';
import { Stats } from './Stats';


export type AttackType = typeof ATTACK_TYPE[keyof typeof ATTACK_TYPE];
export type DefenceType = typeof DEFENCE_TYPE[keyof typeof DEFENCE_TYPE];

export interface AttackResult {
    type: AttackType;
    value: number;
    attacker?: Character;
    recordId?: number;
}
export interface DefenceResult {
    type: DefenceType;
    value: number;
    attacker?: Character;
    recordId?: number;
}

export type AttackFunction = (attacker: Character, ...args: any[]) => AttackResult;
export type DefenceFunction = (defender: Character, attack: AttackResult, ...args: any[]) => DefenceResult;

// export type DamageCalculation = {
//     [key in AttackType]: (stats: Stats) => number;
// };

export type DamageCalculation = (stats: Stats) => number;

export type DefenceCalculation = (incomingDamage: number, stats: Stats) => number;

export type CombatBehaviorConstructor = {
    attack: AttackFunction,
    damageCalculation: DamageCalculation,
    defence: DefenceFunction,
    defenceCalculation: DefenceCalculation,
}

const DEFAULT_DAMAGE_CALCULATION: DamageCalculation = (stats: Stats) => stats.attack;

const DEFAULT_ATTACK_FUNCTION: AttackFunction = (character) => ({
    type: ATTACK_TYPE.NORMAL,
    value: DEFAULT_DAMAGE_CALCULATION(character.stats),
});

const DEFAULT_DEFENCE_CALCULATION: DefenceCalculation = (incoming: number, stats: Stats) => {
    const defence = stats.defence;
    return Math.max(0, incoming - defence);
};

const DEFAULT_DEFENCE_FUNCTION: DefenceFunction = (character, attack) => ({
    type: DEFENCE_TYPE.NORMAL,
    value: DEFAULT_DEFENCE_CALCULATION(attack.value, character.stats),
});

export const DEFAULT_COMBAT_BEHAVIOR_CONFIG: CombatBehaviorConstructor = {
    attack: DEFAULT_ATTACK_FUNCTION,
    damageCalculation: DEFAULT_DAMAGE_CALCULATION,
    defence: DEFAULT_DEFENCE_FUNCTION,
    defenceCalculation: DEFAULT_DEFENCE_CALCULATION,
};

export class CombatBehavior {
    attack: AttackFunction;
    defence: DefenceFunction;
    damageCalculation: DamageCalculation;
    defenceCalculation: DefenceCalculation;

    constructor(config: Partial<CombatBehaviorConstructor> = {}) {
        const fallback = DEFAULT_COMBAT_BEHAVIOR_CONFIG;

        this.attack = config.attack || fallback.attack;
        this.damageCalculation = config.damageCalculation || fallback.damageCalculation;
        this.defence = config.defence || fallback.defence;
        this.defenceCalculation = config.defenceCalculation || fallback.defenceCalculation;
    }
}
