import type { Character, Item } from '../../../src';
import type { ElementId } from './elements';

export type DamageKind = 'physical' | 'magical' | 'true';

export type DamageComponent = {
    element: ElementId;
    amount: number;
    label: string;
    // Physical by default; 'true' components skip every mitigation.
    kind?: DamageKind;
    // Set by the crit roll so breakdowns and logs can show it.
    crit?: boolean;
    // "Weapon/skill +X% against barriers" only applies while the target
    // has a barrier.
    barrierMultiplier?: number;
    // This component is on-hit damage and can feed lifesteal.
    onHit?: boolean;
};

export type ItemAttackContext = {
    attacker: Character;
    defender: Character;
    item: Item;
    components: DamageComponent[];
};

export type ItemHitContext = {
    attacker: Character;
    defender: Character;
    item: Item;
    damage: number;
};

export type ImpactHitContext = {
    attacker: Character;
    defender: Character;
    impactHits: number;
    components: DamageComponent[];
    random: () => number;
};

export type ImpactProc = {
    id: string;
    moment: 'hit' | 'impact';
    every: number;
    perTarget?: boolean;
    onTrigger: (ctx: ImpactHitContext) => void;
};

export type ReactionContext = {
    attacker: Character;
    defender: Character;
    incomingDamage: number;
    impactHits: number;
    random: () => number;
};

export type ReactionResult = {
    damage: number;
    counter?: DamageComponent[];
    note?: string;
};

export type ReactionHandler = (context: ReactionContext) => ReactionResult | null;
