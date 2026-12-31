import type { Character } from '../../src';
import type { StatusDefinition } from '../../src';
import {
    hasteStatus,
    rageStatus,
    gateOpenedStatus,
    fastDrawStatus,
    perceptionStatus,
    weakPointAttackStatus,
    weakPointDefenceStatus,
    impetuStatus,
    disarmStatus,
    defenceStandStatus,
    captainDisciplineStatus,
    footShotStatus,
    concentrationStatus,
    astraStatus,
    stunStatus,
    blindStatus,
    knifeMasteryStatus,
    scorbutoStatus,
} from './statuses';
import { hasStatusNamed } from './statuses';
import { FATIGUE } from './combat/fatigue';
import { statusModifierSummary } from './statuses';
import type { DamageComponent, ImpactProc, ReactionHandler } from './damage/contracts';
import type { ConditionInput } from './combat/conditions';
import { addReaction, removeReaction } from './damage/reactions';

export type SkillTargeting = 'ENEMY' | 'ALLY' | 'ALL_ENEMIES' | 'ALL_ALLIES' | 'SELF' | 'ANY';

// A reactive skill: it fires when the bearer is attacked instead of
// being chosen as an action.
export type ReactionSpec = {
    // Percent chance (0-100) the reaction triggers on being attacked.
    chance?: number;
    // When true the defender takes no damage (Parry).
    negate?: boolean;
    // Answer once per impact hit received instead of once per attack
    // (Spike Shield builds one counter per impact hit).
    perImpact?: boolean;
    // The counter-attack the defender builds back at the attacker: a
    // list of damage components, resolved as a real attack instance by
    // whoever applies the hit (mitigated, crit-able, full pipeline).
    counterComponents?: (context: {
        // The would-be damage of the hit (before negation).
        incomingDamage: number;
        attacker: Character;
        defender: Character;
    }) => DamageComponent[];
};

// Who the planner prefers when a support skill needs targets.
export type AutoTargetPreference =
    | 'lowest_hp'
    | 'most_negative_statuses'
    | 'highest_attack';

/**
 * Automatic use policy for the auto battles (interval/hybrid engines).
 * Eligible skills roll independently in catalog order: the first one
 * whose conditions pass, cooldown is ready and chance roll succeeds
 * wins; otherwise the fighter does a basic attack. No policy = the
 * skill is never used automatically.
 */
export type AutoUsePolicy = {
    // Percent chance (0-100) per eligible action. Default 100.
    chancePercent?: number;
    // Patience: the chance grows by this many points per action the
    // conditions held while the roll failed, so sustained problems are
    // eventually answered without early spam. Resets when the
    // conditions stop holding or the skill fires.
    chanceRampPerAction?: number;
    // Ceiling of the ramped chance (default 100).
    maxChance?: number;
    // How many of the fighter's subsequent actions the skill stays
    // locked after a use. Default 0 (usable every action).
    cooldownActions?: number;
    // The lock is shared across the fighter's whole side: only one
    // member may cast this skill per window (decays once per side
    // action). Two healers never both Dispel the same turn.
    sharedCooldown?: boolean;
    // Eligibility conditions. Default: no conditions (always eligible).
    conditions?: ConditionInput[];
    // 'all': every condition must hold (default). 'any': one is enough.
    conditionMatch?: 'all' | 'any';
    // Who the planner prefers when the skill needs targets (Dispel ->
    // most debuffed ally, Cure -> lowest hp, Weak Point -> strongest
    // enemy). Without it the historic taunt-weighted pick applies.
    target?: { side: 'ally' | 'enemy'; prefer: AutoTargetPreference };
};

/**
 * Feature-level skill specification. The web layer resolves these
 * specs through the compound damage composer and the status system.
 */
export type SkillTag =
    | 'damage'
    | 'damage_physical'
    | 'damage_magical'
    | 'debuff'
    | 'buff'
    | 'heal'
    | 'regen'
    | 'barrier'
    | 'cover'
    | 'support'
    | 'taunt'
    | 'tank'
    | 'control'
    | 'cleanse'
    | 'execute';

export type SkillSpec = {
    id: string;
    name: string;
    description: string;
    targeting: SkillTargeting;
    numberOfTargets?: number;
    // Priority tier (0 = normal): actions resolve by priority first and
    // speed second. No skill defines one yet, the field is ready for it.
    priority?: number;
    // The mana the skill spends when cast (0/unset = free). The battle
    // engines hide skills the fighter cannot afford and deduct the cost
    // on use.
    manaCost?: number;
    // Extra mana added per cast after the 2nd use in the same battle
    // (defaults to MANA.defaultManaGrowth when manaCost > 0).
    manaGrowth?: number;
    // The cast effect time: how long the skill's animation plays over
    // the target (the battle WAITS for it before the next action).
    // Undefined = the default per damage kind (physical slash /
    // magical blast).
    animationMs?: number;
    // The hp share the skill consumes on cast (30 = 30% of the user's
    // TOTAL hp, at least 1). Paid together with the mana cost; the
    // fighter must survive the payment (at least 1 hp left).
    hpCostPercent?: number;
    // Only usable while the bearer wears a shield:
    // the UI disables it and the engine refuses it otherwise.
    requiresShield?: boolean;
    // Attack reach of the skill. Spells default to 'all' (every row).
    rangeOf?: 'short' | 'long' | 'all';
    // When true, picking 1 target automatically pierces into 1 enemy in
    // every occupied row behind it (front -> center -> back).
    pierceLine?: boolean;
    // Damage components resolved with the compound damage composer.
    damage?: DamageComponent[];
    // Dynamic damage: computed from the actor at resolution time
    // (e.g. 20 + 30% of attack). Replaces `damage` when present.
    damageFor?: (actor: Character) => DamageComponent[];
    // This skill's physical damage is on-hit damage for lifesteal.
    onHit?: boolean;
    // "This skill deals +X% against barriers" applied to its damage
    // components unless a component overrides it.
    barrierMultiplier?: number;
    // Flat heal applied to every target.
    heal?: number;
    // Flat barrier granted to every target (before any barrier-gain
    // reduction the target carries).
    barrier?: number;
    // Flat barrier granted to the caster, for defensive skills.
    barrierSelf?: number;
    // Dynamic heal: computed per target at resolution time (Cure:
    // 60% of the target's hp, capped). Replaces `heal` when present.
    healFor?: (actor: Character, target: Character) => number;
    statusOnTargets?: StatusDefinition;
    // Several statuses on the targets at once (Weak Point applies two
    // debuffs with different durations).
    statusesOnTargets?: StatusDefinition[];
    statusOnSelf?: StatusDefinition;
    // Status removal, resolved by the target's side: Dispel removes
    // positive statuses from enemies and negative ones from allies.
    dispel?: {
        onEnemy?: 'positive' | 'negative' | 'all';
        onAlly?: 'positive' | 'negative' | 'all';
    };
    // Cover: the target ally is protected by the caster — the given
    // share of the next non-status hit it receives is redirected to
    // the caster. Targets a single ally.
    cover?: { percent: number };
    // Fatigue change applied to the caster on use (negative restores,
    // e.g. Rest: -20).
    fatigueDelta?: number;
    // When the bearer has a status with this NAME, the skill is hidden
    // from the menus (activation skills like Open Gate disappear once
    // the affinity they awaken is already active).
    hideWhenStatus?: string;
    // Reactive behavior when the bearer is attacked (autofights).
    reaction?: ReactionSpec;
    // AI-facing tags: what the skill is FOR. Omitted = inferred from
    // the effect fields by the combat AI.
    tags?: SkillTag[];
    // Automatic use policy in the auto battles.
    auto?: AutoUsePolicy;
    // Impact pipeline: counter-driven effects the bearer's hits run
    // while the character knows this skill (Silver Bullets).
    impactProcs?: ImpactProc[];
    // When true, selecting this skill in combat opens the party's
    // consumable bag instead of casting a fixed effect directly.
    consumableCommand?: boolean;
    // Passive skills are always applied in battle and never castable:
    // the battle kits filter them out of the action menus.
    passive?: boolean;
    // Affinity XP accumulated by the caster each time this skill is used
    // in combat; transferred at battle end only if the caster finishes alive.
    affinityXp?: number;
    // Disarm (Weapon Disarm): detach the target's primary weapon for the
    // rest of the battle; the engine restores it at battle end.
    disarmWeapon?: boolean;
    // X-mastery passives: `proficiency` widens the weapon types the
    // character may equip; `status` is the battle reward while the
    // required weapon is equipped (checked at battle start).
    mastery?: { weaponType?: string; proficiency?: boolean; status?: StatusDefinition };
    // Crew passive: count living allies whose held job is jobId and give
    // each of them attack + count * attackPerMember.
    crew?: { jobId: string; attackPerMember: number };
};

// The global skill dictionary: EVERY skill that exists in the app is
// declared here, once, keyed by its id (the key and the spec's id are
// the same value). Content references skills only through ids; the
// catalog resolves them in O(1).
export const OBJECTS_SKILL_ID = 'objects';

const RAW_SKILLS = {
    objects: {
        id: 'objects',
        name: 'Objects',
        description: 'Use a consumable item from the party inventory on any single target.',
        targeting: 'ANY',
        numberOfTargets: 1,
        consumableCommand: true,
    },
    spike_shield: {
        id: 'spike_shield',
        name: 'Spike Shield',
        description:
            'Answers every impact hit received with a counter-attack of ' +
            '[armor]10 + 20% of your defence[/armor] as [physical]physical damage[/physical].',
        targeting: 'SELF',
        reaction: {
            chance: 100,
            perImpact: true,
            counterComponents: ({ defender }) => [{
                kind: 'physical',
                element: 'physical',
                amount: Math.round((10 + defender.getStat('defence') * 0.2) * 100) / 100,
                label: 'Spike Shield',
            }],
        },
    },
    parry: {
        id: 'parry',
        name: 'Parry',
        description:
            'Negates the incoming attack and answers with a counter-attack of ' +
            '[physical]70% of its damage as physical damage[/physical].',
        targeting: 'SELF',
        reaction: {
            chance: 100,
            negate: true,
            counterComponents: ({ incomingDamage }) => [{
                kind: 'physical',
                element: 'physical',
                amount: Math.round(incomingDamage * 0.7 * 100) / 100,
                label: 'Parry',
            }],
        },
    },
    haste: {
        id: 'haste',
        name: 'Haste',
        description: 'Raises [speed]speed by 8[/speed] for 3 turns.',
        targeting: 'SELF',
        statusOnSelf: hasteStatus(),
    },
    rage: {
        id: 'rage',
        name: 'Rage',
        description: '[physical]Attack +20%[/physical], [armor]defence −20%[/armor] and [speed]speed +4[/speed] for 3 turns.',
        targeting: 'SELF',
        statusOnSelf: rageStatus(),
    },
    fire_breath: {
        id: 'fire_breath',
        name: 'Fire Breath',
        description:
            'Deals [physical]20 + 30% of your attack[/physical] as ' +
            '[fire]magical fire damage[/fire] to every enemy.',
        targeting: 'ALL_ENEMIES',
        affinityXp: 15,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'fire',
            amount: Math.round((20 + actor.getStat('attack') * 0.3) * 100) / 100,
            label: 'Fire Breath',
        }],
    },
    rest: {
        id: 'rest',
        name: 'Rest',
        description: 'Recovers 20 fatigue.',
        targeting: 'SELF',
        fatigueDelta: -20,
    },
    open_gate: {
        id: 'open_gate',
        name: 'Open Gate',
        description: 'Awakens the Gate affinity: unlocks Fire Breath for the rest of the fight.',
        targeting: 'SELF',
        affinityXp: 20,
        statusOnSelf: gateOpenedStatus(),
        hideWhenStatus: 'Gate Opened',
    },
    boss_regen: {
        id: 'boss_regen',
        name: 'Regeneration',
        description: 'The chief closes its wounds: [heal]heals 25 hp[/heal].',
        targeting: 'SELF',
        heal: 25,
        auto: {
            chancePercent: 100,
            cooldownActions: 4,
            conditions: [{ subject: 'self', stat: 'hp', compare: 'below', value: 50, valueType: 'percent' }],
        },
    },

    fast_draw: {
        id: 'fast_draw',
        name: 'Fast Draw',
        description: '[speed]Speed +8[/speed] for 6 turns.',
        targeting: 'SELF',
        affinityXp: 12,
        statusOnSelf: fastDrawStatus(),
        manaCost: 16,
    },
    perception: {
        id: 'perception',
        name: 'Perception',
        description: '[evasion]Evasion +20[/evasion] and [crit]crit chance +10%[/crit] for 5 turns.',
        targeting: 'SELF',
        affinityXp: 12,
        statusOnSelf: perceptionStatus(),
        manaCost: 12,
    },
    disarm: {
        id: 'disarm',
        name: 'Hand Hit',
        description: 'The target\'s [physical]attack -40%[/physical] for 5 turns.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        statusOnTargets: disarmStatus(),
        manaCost: 16,
    },
    stand: {
        id: 'stand',
        name: 'Stand',
        description: '[armor]Defence +60%[/armor], [mr]magic defence +30%[/mr] for 5 turns.',
        targeting: 'SELF',
        statusOnSelf: defenceStandStatus(),
        manaCost: 16,
    },
    foot_shot: {
        id: 'foot_shot',
        name: 'Foot Shot',
        description: 'The enemy\'s [speed]speed -80%[/speed], [armor]defence -20%[/armor] for 2 turns.',
        targeting: 'ENEMY',
        statusOnTargets: footShotStatus(),
        manaCost: 16,
    },
    concentration: {
        id: 'concentration',
        name: 'Concentration',
        description: '[crit]Crit chance +70%[/crit] and [crit]crit multiplier +0.40[/crit]; consumed on your next basic attack.',
        targeting: 'SELF',
        statusOnSelf: concentrationStatus(70, 0.40),
        manaCost: 18,
    },
    perno_magico: {
        id: 'perno_magico',
        name: 'Perno Mágico',
        description: 'Deals [magical]60% of your magic[/magical] as [magical]magical damage[/magical].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((actor.getStat('magic') * 0.6) * 100) / 100,
            label: 'Perno Mágico',
        }],
        manaCost: 16,
    },
    healing_whispers: {
        id: 'healing_whispers',
        name: 'Healing Whispers',
        description: '[heal]Heals[/heal] [magical]60% of your magic[/magical].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        healFor: (actor) => Math.round((actor.getStat('magic') * 0.6) * 100) / 100,
        manaCost: 16,
        manaGrowth: 4,
    },
    // ------------------------------------------------------------------
    // The new act-2 kit (defined but NOT wired into any job yet): the
    // protection layer, the hp-paid strike, the shield-gated bash and
    // the reusable Blind/Stun statuses they apply.
    // ------------------------------------------------------------------
    astra: {
        id: 'astra',
        name: 'Astra',
        description: 'Shields the whole team from bad statuses while it lasts.',
        targeting: 'ALL_ALLIES',
        statusOnTargets: astraStatus(),
        manaCost: 14,
    },
    derribo: {
        id: 'derribo',
        name: 'Derribo',
        description:
            'A crushing blow: [physical]140% of your attack as physical damage[/physical]. ' +
            'Costs [hp]25% of your hp[/hp].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'physical',
            amount: Math.round(actor.getStat('attack') * 1.4 * 100) / 100,
            label: 'Derribo',
        }],
        hpCostPercent: 25,
        manaCost: 14,
        manaGrowth: 4,
    },
    shield_bash: {
        id: 'shield_bash',
        name: 'Shield Bash',
        description: '[physical]40% of your attack as blunt physical damage[/physical], the target is stunned for 1 turn, ' +
            'and you gain a [barrier]25 barrier[/barrier]. Needs a shield.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'blunt',
            amount: Math.round(actor.getStat('attack') * 0.4 * 100) / 100,
            label: 'Shield Bash',
        }],
        statusOnTargets: stunStatus(),
        barrierSelf: 25,
        manaCost: 10,
        requiresShield: true,
    },
    piercing_shot: {
        id: 'piercing_shot',
        name: 'Piercing Shot',
        description: 'Fires a bolt dealing [physical]90% of your attack[/physical] to 1 target and ' +
            'piercing 1 enemy in each row behind it.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'all',
        pierceLine: true,
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'pierce',
            amount: Math.round(actor.getStat('attack') * 0.9 * 100) / 100,
            label: 'Piercing Shot',
        }],
        manaCost: 14,
    },
    nature_salve: {
        id: 'nature_salve',
        name: 'Nature Salve',
        description: 'Washes the bad statuses off an ally.',
        targeting: 'ALLY',
        numberOfTargets: 1,
        dispel: { onAlly: 'negative' },
        manaCost: 8,
    },
    focus_the_eyes: {
        id: 'focus_the_eyes',
        name: 'Focus the Eyes',
        description: 'Blinds the enemy: [accuracy]accuracy −45%[/accuracy] for 3 turns.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        statusOnTargets: blindStatus(),
    },
    double_strike: {
        id: 'double_strike',
        name: 'Double Strike',
        description: '[magical]8 + 80% of your magic as magic damage[/magical] to 2 targets.',
        targeting: 'ENEMY',
        numberOfTargets: 2,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((8 + actor.getStat('magic') * 0.8) * 100) / 100,
            label: 'Double Strike',
        }],
        manaCost: 24,
    },
    weak_point: {
        id: 'weak_point',
        name: 'Weak Point',
        description: 'The enemy\'s [physical]attack -40%[/physical] for 4 turns and [armor]defence -40%[/armor] for 3 turns.',
        targeting: 'ENEMY',
        statusesOnTargets: [weakPointAttackStatus(), weakPointDefenceStatus()],
        manaCost: 14,
        manaGrowth: 2,
        // The archer exploits enemies that are still at full strength:
        // not a single enemy carries a debuff yet (any + negate).
        auto: {
            conditions: [{
                subject: 'enemy',
                match: 'any',
                negate: true,
                hasStatus: { polarity: 'negative' },
            }],
            chancePercent: 45,
            chanceRampPerAction: 10,
            maxChance: 90,
            cooldownActions: 3,
            target: { side: 'enemy', prefer: 'highest_attack' },
        },
    },
    dispel: {
        id: 'dispel',
        name: 'Dispel',
        description: 'Removes positive statuses from enemies and negative statuses from allies. Pick 1 or 2 targets.',
        targeting: 'ANY',
        numberOfTargets: 2,
        dispel: { onEnemy: 'positive', onAlly: 'negative' },
        manaCost: 14,
        manaGrowth: 2,
        // The healer answers trouble: any ally carrying a debuff makes
        // Dispel eligible, with growing insistence while it lingers.
        auto: {
            conditions: [{
                subject: 'ally',
                match: 'any',
                hasStatus: { polarity: 'negative' },
            }],
            chancePercent: 60,
            chanceRampPerAction: 15,
            maxChance: 100,
            cooldownActions: 2,
            sharedCooldown: true,
            target: { side: 'ally', prefer: 'most_negative_statuses' },
        },
    },
    cure: {
        id: 'cure',
        name: 'Cure',
        description: '[heal]Heals 60% of the target\'s hp[/heal], capped at [hp]40 hp[/hp].',
        targeting: 'ANY',
        numberOfTargets: 1,
        healFor: (_actor, target) =>
            Math.min(40, Math.round(target.getStat('totalHp') * 0.6 * 100) / 100),
        manaCost: 16,
        manaGrowth: 4,
        // The healer answers wounds: whenever the most hurt ally drops
        // below 30% hp, Cure locks on the lowest-hp ally. The shared
        // cooldown keeps a whole line of mages from over-healing the
        // same wound at once.
        auto: {
            conditions: [{ ref: 'lowestAllyHpBelow30' }],
            chancePercent: 100,
            cooldownActions: 2,
            sharedCooldown: true,
            target: { side: 'ally', prefer: 'lowest_hp' },
        },
    },
    impetu: {
        id: 'impetu',
        name: 'Impetu',
        description: '[physical]Attack +10 and +20%[/physical], [speed]speed +10[/speed] for 1 turn.',
        targeting: 'SELF',
        statusOnSelf: impetuStatus(),
        manaCost: 14,
        manaGrowth: 2,
    },
    first_aid: {
        id: 'first_aid',
        name: 'First Aid',
        description: '[heal]Heals a target[/heal] for [physical]40% of the user\'s attack[/physical].',
        targeting: 'ANY',
        numberOfTargets: 1,
        healFor: (actor) => Math.round(actor.getStat('attack') * 0.4 * 100) / 100,
        manaCost: 12,
        manaGrowth: 3,
    },
    cover: {
        id: 'cover',
        name: 'Cover',
        description:
            'Protects an ally: the caster intercepts 60% of the next hit the ally receives, ' +
            'through the caster\'s own [armor]defence[/armor].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        cover: { percent: 60 },
        manaCost: 12,
        manaGrowth: 2,
    },
    silver_bolts: {
        id: 'silver_bolts',
        name: 'Silver Bolts',
        description:
            'Passive: every 3rd hit against the same enemy deals [hp]10% of its max hp[/hp] as ' +
            '[true]true damage[/true].',
        targeting: 'ENEMY',
        impactProcs: [
            {
                id: 'silver_bolts',
                moment: 'hit',
                every: 3,
                perTarget: true,
                onTrigger: (ctx) => {
                    ctx.components.push({
                        kind: 'true',
                        element: 'true',
                        amount: Math.round(ctx.defender.getStat('totalHp') * 0.1 * 100) / 100,
                        label: 'Silver Bolts',
                    });
                },
            },
        ],
    },
    // ------------------------------------------------------------------
    // Skill ranks (job enhancement levels). Each rank is its own catalog
    // entry; the job ladders point at them. Placeholder scaling until
    // the real numbers land: damage/heal ×1.4 (rank 2) and ×1.8
    // (rank 3), statuses +1/+2 turns (Concentration +5/+10 points),
    // mana +4/+8 (Astra and Nature Salve get cheaper instead).
    // ------------------------------------------------------------------
    disarm_2: {
        id: 'disarm_2',
        name: 'Hand Hit +',
        description: 'The target\'s [physical]attack -65%[/physical] for 5 turns.',
        targeting: 'ANY',
        numberOfTargets: 1,
        rangeOf: 'short',
        statusOnTargets: disarmStatus(5, 65),
        manaCost: 18,
    },
    disarm_3: {
        id: 'disarm_3',
        name: 'Hand Hit ++',
        description: 'The target\'s [physical]attack -65%[/physical] for 6 turns.',
        targeting: 'ANY',
        numberOfTargets: 1,
        rangeOf: 'short',
        statusOnTargets: disarmStatus(6, 65),
        manaCost: 20,
    },
    stand_2: {
        id: 'stand_2',
        name: 'Stand +',
        description: '[armor]Defence +70%[/armor], [mr]magic defence +50%[/mr] for 5 turns.',
        targeting: 'SELF',
        statusOnSelf: defenceStandStatus(5, 70, 50),
        manaCost: 18,
    },
    stand_3: {
        id: 'stand_3',
        name: 'Stand ++',
        description: '[armor]Defence +80%[/armor], [mr]magic defence +60%[/mr] for 6 turns.',
        targeting: 'SELF',
        statusOnSelf: defenceStandStatus(6, 80, 60),
        manaCost: 20,
    },
    foot_shot_2: {
        id: 'foot_shot_2',
        name: 'Foot Shot +',
        description: 'The enemy\'s [speed]speed -80%[/speed] and [armor]defence -30%[/armor] for 3 turns.',
        targeting: 'ENEMY',
        statusOnTargets: footShotStatus(3, 80, 30),
        manaCost: 18,
    },
    foot_shot_3: {
        id: 'foot_shot_3',
        name: 'Foot Shot ++',
        description: 'The enemy\'s [speed]speed -80%[/speed] and [armor]defence -30%[/armor] for 3 turns.',
        targeting: 'ENEMY',
        numberOfTargets: 2,
        statusOnTargets: footShotStatus(3, 80, 30),
        manaCost: 20,
    },
    concentration_2: {
        id: 'concentration_2',
        name: 'Concentration +',
        description: '[crit]Crit chance +55%[/crit] and [crit]crit multiplier +0.85[/crit], consumed on your next basic attack.',
        targeting: 'SELF',
        statusOnSelf: concentrationStatus(55, 0.85),
        manaCost: 18,
    },
    concentration_3: {
        id: 'concentration_3',
        name: 'Concentration ++',
        description: '[crit]Crit chance +70%[/crit] and [crit]crit multiplier +1[/crit]; consumed on your next basic attack.',
        targeting: 'SELF',
        statusOnSelf: concentrationStatus(70, 1),
        manaCost: 22,
    },
    perno_magico_2: {
        id: 'perno_magico_2',
        name: 'Perno Mágico +',
        description: 'Deals [magical]85% of your magic[/magical] as [magical]magical damage[/magical].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((actor.getStat('magic') * 0.85) * 100) / 100,
            label: 'Perno Mágico II',
        }],
        manaCost: 16,
    },
    perno_magico_3: {
        id: 'perno_magico_3',
        name: 'Perno Mágico ++',
        description: 'Deals [magical]110% of your magic[/magical] as [magical]magical damage[/magical].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((actor.getStat('magic') * 1.1) * 100) / 100,
            label: 'Perno Mágico III',
        }],
        manaCost: 18,
    },
    healing_whispers_2: {
        id: 'healing_whispers_2',
        name: 'Healing Whispers +',
        description: '[heal]Heals[/heal] [magical]84% of your magic[/magical].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        healFor: (actor) => Math.round((actor.getStat('magic') * 0.84) * 100) / 100,
        manaCost: 20,
        manaGrowth: 4,
    },
    healing_whispers_3: {
        id: 'healing_whispers_3',
        name: 'Healing Whispers ++',
        description: '[heal]Heals[/heal] [magical]108% of your magic[/magical].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        healFor: (actor) => Math.round((actor.getStat('magic') * 1.08) * 100) / 100,
        manaCost: 24,
        manaGrowth: 4,
    },
    shield_bash_2: {
        id: 'shield_bash_2',
        name: 'Shield Bash +',
        description:
            '[physical]56% of your attack as blunt physical damage[/physical], ' +
            'and the target is stunned for 1 turn. Needs a shield.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'blunt',
            amount: Math.round(actor.getStat('attack') * 0.56 * 100) / 100,
            label: 'Shield Bash +',
        }],
        statusOnTargets: stunStatus(),
        manaCost: 14,
        requiresShield: true,
    },
    shield_bash_3: {
        id: 'shield_bash_3',
        name: 'Shield Bash ++',
        description:
            '[physical]72% of your attack[/physical] and [armor]30% of your defence[/armor] as ' +
            '[physical]blunt physical damage[/physical], and the target is stunned for 1 turn. Needs a shield.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'blunt',
            amount: Math.round((actor.getStat('attack') * 0.72 + actor.getStat('defence') * 0.3) * 100) / 100,
            label: 'Shield Bash ++',
        }],
        statusOnTargets: stunStatus(),
        manaCost: 18,
        requiresShield: true,
    },
    derribo_2: {
        id: 'derribo_2',
        name: 'Derribo +',
        description:
            'A crushing blow: [physical]196% of your attack as physical damage[/physical]. ' +
            'Costs [hp]30% of your hp[/hp].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'physical',
            amount: Math.round(actor.getStat('attack') * 1.96 * 100) / 100,
            label: 'Derribo +',
        }],
        hpCostPercent: 30,
        manaCost: 16,
        manaGrowth: 4,
    },
    derribo_3: {
        id: 'derribo_3',
        name: 'Derribo ++',
        description:
            'A crushing blow: [physical]252% of your attack as physical damage[/physical]. ' +
            'Costs [hp]30% of your hp[/hp].',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'short',
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'physical',
            amount: Math.round(actor.getStat('attack') * 2.52 * 100) / 100,
            label: 'Derribo ++',
        }],
        hpCostPercent: 30,
        manaCost: 18,
        manaGrowth: 4,
    },
    piercing_shot_2: {
        id: 'piercing_shot_2',
        name: 'Piercing Shot +',
        description: 'Fires a bolt dealing [physical]125% of your attack[/physical] to 1 target and ' +
            'piercing 1 enemy in each row behind it.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'all',
        pierceLine: true,
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'pierce',
            amount: Math.round(actor.getStat('attack') * 1.25 * 100) / 100,
            label: 'Piercing Shot +',
        }],
        manaCost: 16,
    },
    piercing_shot_3: {
        id: 'piercing_shot_3',
        name: 'Piercing Shot ++',
        description: 'Fires a bolt dealing [physical]160% of your attack[/physical] to 1 target and ' +
            'piercing 1 enemy in each row behind it.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        rangeOf: 'all',
        pierceLine: true,
        damageFor: (actor) => [{
            kind: 'physical',
            element: 'pierce',
            amount: Math.round(actor.getStat('attack') * 1.6 * 100) / 100,
            label: 'Piercing Shot ++',
        }],
        manaCost: 18,
    },
    nature_salve_2: {
        id: 'nature_salve_2',
        name: 'Nature Salve +',
        description: 'Washes the bad statuses off an ally, [heal]heals 15% of their max HP[/heal].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        dispel: { onAlly: 'negative' },
        manaCost: 6,
        healFor: (_actor, target) => Math.round(target.getStat('totalHp') * 0.15 * 100) / 100,
    },
    nature_salve_3: {
        id: 'nature_salve_3',
        name: 'Nature Salve ++',
        description: 'Washes the bad statuses off an ally, [heal]heals 25% of their max HP[/heal].',
        targeting: 'ALLY',
        numberOfTargets: 1,
        dispel: { onAlly: 'negative' },
        manaCost: 4,
        healFor: (_actor, target) => Math.round(target.getStat('totalHp') * 0.25 * 100) / 100,
    },
    focus_the_eyes_2: {
        id: 'focus_the_eyes_2',
        name: 'Focus the Eyes +',
        description: 'Blinds the enemy: [accuracy]accuracy −45%[/accuracy] for 4 turns.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        statusOnTargets: blindStatus(4),
    },
    focus_the_eyes_3: {
        id: 'focus_the_eyes_3',
        name: 'Focus the Eyes ++',
        description: 'Blinds the enemy: [accuracy]accuracy −45%[/accuracy] for 4 turns.',
        targeting: 'ENEMY',
        numberOfTargets: 2,
        statusOnTargets: blindStatus(4),
    },
    double_strike_2: {
        id: 'double_strike_2',
        name: 'Double Strike +',
        description: '[magical]12 + 112% of your magic as magic damage[/magical] to 2 targets.',
        targeting: 'ENEMY',
        numberOfTargets: 2,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((12 + actor.getStat('magic') * 1.12) * 100) / 100,
            label: 'Double Strike +',
        }],
        manaCost: 26,
    },
    double_strike_3: {
        id: 'double_strike_3',
        name: 'Double Strike ++',
        description: '[magical]16 + 144% of your magic as magic damage[/magical] to 2 targets.',
        targeting: 'ENEMY',
        numberOfTargets: 2,
        damageFor: (actor) => [{
            kind: 'magical',
            element: 'arcane',
            amount: Math.round((16 + actor.getStat('magic') * 1.44) * 100) / 100,
            label: 'Double Strike ++',
        }],
        manaCost: 28,
    },
    astra_2: {
        id: 'astra_2',
        name: 'Astra +',
        description: 'Shields the whole team from bad statuses while it lasts.',
        targeting: 'ALL_ALLIES',
        statusOnTargets: astraStatus(),
        manaCost: 12,
    },
    astra_3: {
        id: 'astra_3',
        name: 'Astra ++ ',
        description: 'Shields the whole team from bad statuses while it lasts.',
        targeting: 'ALL_ALLIES',
        statusOnTargets: astraStatus(),
        manaCost: 10,
    },
    captain_discipline: {
        id: 'captain_discipline',
        name: "Captain's Discipline",
        description: 'Passive: the captain holds the line with [armor]+20% defence[/armor] and [mr]+10% magic defence[/mr].',
        targeting: 'SELF',
        statusOnSelf: captainDisciplineStatus(),
        passive: true,
    },
    // --- Pirate job skills (maxLevel 1 until growth values land) --------
    knife_mastery: {
        id: 'knife_mastery',
        name: 'Knife Mastery',
        description: 'Passive: may wield knives, and while a knife is equipped gains [physical]+5 attack[/physical].',
        targeting: 'SELF',
        mastery: { weaponType: 'knife', proficiency: true, status: knifeMasteryStatus(5) },
        passive: true,
    },
    disarm_weapon: {
        id: 'disarm_weapon',
        name: 'Weapon Disarm',
        description: 'Knocks the target\'s weapon out of its hands until the end of the fight.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        manaCost: 12,
        disarmWeapon: true,
    },
    escorbuto: {
        id: 'escorbuto',
        name: 'Scorbuto',
        description: 'Scurvy: [armor]defence[/armor] and [accuracy]accuracy[/accuracy] down for 3 actions.',
        targeting: 'ENEMY',
        numberOfTargets: 1,
        manaCost: 10,
        statusOnTargets: scorbutoStatus(3),
    },
    crew: {
        id: 'crew',
        name: 'Crew',
        description: 'Passive: every Pirate in the party gains [physical]+3 attack[/physical] per living Pirate.',
        targeting: 'SELF',
        crew: { jobId: 'pirate', attackPerMember: 3 },
        passive: true,
    },
} satisfies Record<string, SkillSpec>;

// Authored AI tags per skill. Rank variants inherit their base id's tags.
const SKILL_AI_TAGS: Record<string, SkillTag[]> = {
    spike_shield: ['damage_physical', 'tank'],
    parry: ['tank'],
    haste: ['buff'],
    rage: ['buff'],
    fire_breath: ['damage_magical', 'damage'],
    rest: ['support'],
    open_gate: ['buff'],
    boss_regen: ['heal', 'support'],
    fast_draw: ['buff'],
    perception: ['buff'],
    disarm: ['debuff', 'control'],
    stand: ['buff', 'tank'],
    foot_shot: ['debuff', 'control'],
    concentration: ['buff'],
    perno_magico: ['damage_magical', 'damage'],
    healing_whispers: ['heal', 'support'],
    astra: ['buff', 'support'],
    derribo: ['damage_physical', 'damage'],
    shield_bash: ['damage_physical', 'damage', 'control', 'tank'],
    piercing_shot: ['damage_physical', 'damage'],
    nature_salve: ['cleanse', 'support'],
    focus_the_eyes: ['debuff', 'control'],
    double_strike: ['damage_magical', 'damage'],
    weak_point: ['debuff', 'control'],
    dispel: ['cleanse', 'support'],
    cure: ['heal', 'support'],
    impetu: ['buff'],
    first_aid: ['heal', 'support'],
    cover: ['cover', 'support', 'tank'],
    silver_bolts: ['damage'],
    captain_discipline: ['buff', 'support'],
    knife_mastery: ['support'],
    disarm_weapon: ['control', 'debuff'],
    escorbuto: ['debuff', 'control'],
    crew: ['support'],
};

for (const [id, tags] of Object.entries(SKILL_AI_TAGS)) {
    const spec = (RAW_SKILLS as Record<string, SkillSpec>)[id];
    if (spec) spec.tags = tags;
}

// ---------------------------------------------------------------------------
// Skill levels: one definition per skill. The rank entries in the raw
// dictionary (disarm_2, disarm_3...) are folded into `levels` (index 0 =
// level 1) and stay reachable through LEGACY_SKILL_ALIASES so old content,
// skill trees and saves keep resolving.
// ---------------------------------------------------------------------------

export type SkillScalingRow = {
    label: string;
    /** Values per skill level (index 0 = Lv.1, 1 = Lv.2, 2 = Lv.3). */
    values: readonly string[];
    /** Optional semantic markup tag (e.g. 'physical', 'magical', 'heal', 'mana', 'armor', 'hp'). */
    tag?: string;
};

export type SkillDefinition = {
    id: string;
    name: string;
    // Hard cap on the level this skill may reach (1 = never enhanceable).
    maxLevel: number;
    // Passive skills are always applied in battle and never castable.
    passive?: boolean;
    // The spec of each level, index 0 = level 1.
    levels: SkillSpec[];
    // Per-rank stat progression rows shown in the skill upgrade panel.
    scaling?: readonly SkillScalingRow[];
};

const SKILL_SCALING: Readonly<Record<string, readonly SkillScalingRow[]>> = {
    disarm: [
        { label: 'ATK Down', values: ['-40%', '-65%', '-65%'], tag: 'physical' },
        { label: 'Duration', values: ['5t', '5t', '6t'] },
        { label: 'Mana', values: ['16', '18', '20'], tag: 'mana' },
    ],
    stand: [
        { label: 'Defence', values: ['+60%', '+70%', '+80%'], tag: 'armor' },
        { label: 'Mag Def', values: ['+30%', '+50%', '+60%'], tag: 'mr' },
        { label: 'Duration', values: ['5t', '5t', '6t'] },
        { label: 'Mana', values: ['16', '18', '20'], tag: 'mana' },
    ],
    shield_bash: [
        { label: 'Damage', values: ['40% ATK', '56% ATK', '72% ATK + 30% DEF'], tag: 'physical' },
        { label: 'Mana', values: ['10', '14', '18'], tag: 'mana' },
    ],
    derribo: [
        { label: 'Damage', values: ['140% ATK', '196% ATK', '252% ATK'], tag: 'physical' },
        { label: 'HP Cost', values: ['25%', '30%', '30%'], tag: 'hp' },
        { label: 'Mana', values: ['14', '16', '18'], tag: 'mana' },
    ],
    foot_shot: [
        { label: 'DEF Down', values: ['-20%', '-30%', '-30%'], tag: 'armor' },
        { label: 'Duration', values: ['2t', '3t', '3t'] },
        { label: 'Targets', values: ['1', '1', '2'] },
        { label: 'Mana', values: ['16', '18', '20'], tag: 'mana' },
    ],
    concentration: [
        { label: 'Crit', values: ['+70%', '+55%', '+70%'], tag: 'crit' },
        { label: 'Crit Mult', values: ['+0.40', '+0.85', '+1.00'], tag: 'crit' },
        { label: 'Mana', values: ['18', '18', '22'], tag: 'mana' },
    ],
    nature_salve: [
        { label: 'Heal', values: ['0%', '15% HP', '25% HP'], tag: 'heal' },
        { label: 'Mana', values: ['8', '6', '4'], tag: 'mana' },
    ],
    focus_the_eyes: [
        { label: 'Duration', values: ['3t', '4t', '4t'] },
        { label: 'Targets', values: ['1', '1', '2'] },
    ],
    perno_magico: [
        { label: 'Damage', values: ['60% MAG', '85% MAG', '110% MAG'], tag: 'magical' },
        { label: 'Mana', values: ['16', '16', '18'], tag: 'mana' },
    ],
    healing_whispers: [
        { label: 'Heal', values: ['60% MAG', '84% MAG', '108% MAG'], tag: 'heal' },
        { label: 'Mana', values: ['16', '20', '24'], tag: 'mana' },
    ],
    astra: [
        { label: 'Mana', values: ['14', '12', '10'], tag: 'mana' },
    ],
    double_strike: [
        { label: 'Damage', values: ['8+80% MAG', '12+112% MAG', '16+144% MAG'], tag: 'magical' },
        { label: 'Mana', values: ['24', '26', '28'], tag: 'mana' },
    ],
    piercing_shot: [
        { label: 'Damage', values: ['90% ATK', '125% ATK', '160% ATK'], tag: 'physical' },
        { label: 'Rows', values: ['F→C→B', 'F→C→B', 'F→C→B'], tag: 'gold' },
        { label: 'Mana', values: ['14', '16', '18'], tag: 'mana' },
    ],
};

// The ladder skills: base id -> its rank ids in level order.
const RANK_FAMILIES: Record<string, string[]> = {
    disarm: ['disarm', 'disarm_2', 'disarm_3'],
    stand: ['stand', 'stand_2', 'stand_3'],
    shield_bash: ['shield_bash', 'shield_bash_2', 'shield_bash_3'],
    derribo: ['derribo', 'derribo_2', 'derribo_3'],
    piercing_shot: ['piercing_shot', 'piercing_shot_2', 'piercing_shot_3'],
    foot_shot: ['foot_shot', 'foot_shot_2', 'foot_shot_3'],
    concentration: ['concentration', 'concentration_2', 'concentration_3'],
    nature_salve: ['nature_salve', 'nature_salve_2', 'nature_salve_3'],
    focus_the_eyes: ['focus_the_eyes', 'focus_the_eyes_2', 'focus_the_eyes_3'],
    perno_magico: ['perno_magico', 'perno_magico_2', 'perno_magico_3'],
    healing_whispers: ['healing_whispers', 'healing_whispers_2', 'healing_whispers_3'],
    astra: ['astra', 'astra_2', 'astra_3'],
    double_strike: ['double_strike', 'double_strike_2', 'double_strike_3'],
};

for (const [baseId, rankIds] of Object.entries(RANK_FAMILIES)) {
    const tags = SKILL_AI_TAGS[baseId];
    if (!tags) continue;
    for (const rankId of rankIds) {
        const spec = (RAW_SKILLS as Record<string, SkillSpec>)[rankId];
        if (spec) spec.tags = tags;
    }
}

// The legacy rank ids resolve to (base id, level).
export const LEGACY_SKILL_ALIASES: Record<string, { id: string; level: number }> = {};
for (const [baseId, rankIds] of Object.entries(RANK_FAMILIES)) {
    rankIds.forEach((rankId, index) => {
        if (index > 0) LEGACY_SKILL_ALIASES[rankId] = { id: baseId, level: index + 1 };
    });
}

/** The display title of a skill at a level: Name, Name +, Name ++. */
export function skillTitle(name: string, level: number): string {
    return level > 1 ? `${name} ${'+'.repeat(level - 1)}` : name;
}

/** The level-resolved runtime spec of a definition (clamped 1..maxLevel). */
export function resolveSkill(definition: SkillDefinition, level: number): SkillSpec {
    const clamped = Math.min(definition.maxLevel, Math.max(1, Math.round(level)));
    const spec = definition.levels[clamped - 1] ?? definition.levels[0];
    return {
        ...spec,
        id: definition.id,
        name: skillTitle(definition.name, clamped),
        passive: definition.passive ?? spec.passive,
    };
}

// One definition per ladder skill: the base spec plus its rank specs.
export const SKILL_DEFINITIONS: Record<string, SkillDefinition> = {};
for (const [baseId, rankIds] of Object.entries(RANK_FAMILIES)) {
    const base = RAW_SKILLS[baseId as keyof typeof RAW_SKILLS];
    if (!base) continue;
    SKILL_DEFINITIONS[baseId] = {
        id: baseId,
        name: base.name,
        maxLevel: rankIds.length,
        levels: rankIds.map((rankId) => RAW_SKILLS[rankId as keyof typeof RAW_SKILLS] ?? base),
        scaling: SKILL_SCALING[baseId],
    };
}

// Every other skill is a definition too, with a single level (its level is
// always 1 and it is never enhanceable). This keeps the whole catalog
// level-aware, so the UI/resolver never special-cases a skill.
for (const [id, spec] of Object.entries(RAW_SKILLS)) {
    if (SKILL_DEFINITIONS[id] || LEGACY_SKILL_ALIASES[id]) continue;
    SKILL_DEFINITIONS[id] = {
        id,
        name: spec.name,
        maxLevel: 1,
        passive: (spec as SkillSpec).passive,
        levels: [spec],
    };
}

/** The definition of a skill (accepting legacy rank ids). */
export function definitionOf(skillId: string): SkillDefinition | undefined {
    const alias = LEGACY_SKILL_ALIASES[skillId];
    return SKILL_DEFINITIONS[alias?.id ?? skillId];
}

// The public dictionary: every spec (including the legacy rank ids, which
// resolve through the aliases so old content keeps working).
export const SKILL_SPECS = RAW_SKILLS;

// The typed skill id: every id reference in content (kits, defaults) is one
// of these, derived from the dictionary; legacy rank ids resolve through
// LEGACY_SKILL_ALIASES but are not part of the typed content surface.
export type SkillId = keyof typeof SKILL_SPECS;

export function isSkillId(value: unknown): value is SkillId {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SKILL_SPECS, value);
}

// SKILL_SPECS every character knows by default (the fatigue management kit).
export const DEFAULT_SKILLS: SkillId[] = ['rest'];

/**
 * The default kit actually offered to a character. While the fatigue
 * system is switched off, Rest (a pure fatigue skill) is hidden.
 */
export function defaultSkillIds(): string[] {
    return FATIGUE.enabled ? DEFAULT_SKILLS : [];
}

// Base skill ids available per character id: the job of the character
// provides the recruit kits; extra entries live here.
export const CHARACTER_SKILLS: Record<string, SkillId[]> = {
    // The lord's son awakens his Gate affinity first: Fire Breath comes
    // from the awakened status, not from the base kit.
    lord_son: ['open_gate'],
};

export function skillIdsOf(character: Character): string[] {
    // The character's own skills: the generator's explicit kit wins over the
    // content map. Job skills come from the job ladder instead
    // (ownedJobSkills), never from here.
    return character.skillIds ?? CHARACTER_SKILLS[character.id] ?? [];
}

/**
 * Skill ids granted by the character's live statuses (Open Gate grants
 * Fire Breath while the Gate Opened status is active). Because the list
 * is derived, the skills disappear the moment the status is removed —
 * the battle-end cleanup is the removal trigger.
 */
export function grantedSkillIds(character: Character): string[] {
    const granted: string[] = [];
    for (const status of character.statusManager.statuses.values()) {
        for (const skillId of status.definition.grantsSkills ?? []) {
            if (granted.indexOf(skillId) === -1) granted.push(skillId);
        }
    }
    return granted;
}

/**
 * The full skill spec list a battle shows for a character: the given
 * base specs plus the skills granted by live statuses, hiding
 * activation skills whose status is already active.
 */
/** Ids -> resolved specs, for generated fighters and auto planners. */
export function autoSkillSpecsOf(character: Character): SkillSpec[] {
    return skillIdsOf(character)
        .map((id) => specOf(id))
        .filter((spec): spec is SkillSpec => Boolean(spec));
}

export function battleSkillSpecs(character: Character, base: SkillSpec[]): SkillSpec[] {
    const specs: SkillSpec[] = [];
    const add = (spec: SkillSpec | undefined) => {
        if (!spec) return;
        // Passive skills are always on: they never take an action slot.
        if (spec.passive) return;
        if (specs.some((entry) => entry.id === spec.id)) return;
        if (spec.hideWhenStatus && hasStatusNamed(character, spec.hideWhenStatus)) return;
        specs.push(spec);
    };
    for (const spec of base) add(spec);
    for (const skillId of grantedSkillIds(character)) add(specOf(skillId));
    return specs;
}

export function specOf(skillId: string, level?: number): SkillSpec | undefined {
    const definition = definitionOf(skillId);
    if (!definition) return undefined;
    return resolveSkill(definition, LEGACY_SKILL_ALIASES[skillId]?.level ?? level ?? 1);
}

/**
 * The compact effect summary of a skill for UI tooltips: only the stat
 * changes of the statuses it applies ('evasion +20 · critChance +3%'),
 * plus how many turns each status lasts, with no skill name or status
 * titles (the cell label already shows the name). SKILL_SPECS without stat
 * changes fall back to the description.
 */
export function skillEffectSummary(spec: SkillSpec): string {
    const parts: string[] = [];
    const statuses = [
        spec.statusOnSelf,
        spec.statusOnTargets,
        ...(spec.statusesOnTargets ?? []),
    ];
    for (const definition of statuses) {
        if (!definition) continue;
        const modifiers = statusModifierSummary(definition);
        if (modifiers.length === 0) continue;
        const text = definition.turns !== undefined ?
            `${modifiers.join(' · ')} · ${definition.turns} turns` :
            modifiers.join(' · ');
        parts.push(text);
    }
    if (parts.length === 0) return spec.description;
    return parts.join(' · ');
}

/**
 * Every skill defined in the catalog, in definition order. The skill
 * catalog view consumes this.
 */
export function allSkillSpecs(): SkillSpec[] {
    return Object.values(SKILL_SPECS);
}

// ---------------------------------------------------------------------------
// Reactive skill wiring: a skill spec is a piece of data; when a config (or
// a mission) grants the skill to a character, this converts the spec into
// the reactive piece the character carries. The damage resolver knows
// nothing about skills.
//
// The skills module tracks which pieces it attached, so removing a skill
// removes exactly its own piece and never touches pieces from other
// systems.
// ---------------------------------------------------------------------------
export function reactionHandlerFromSpec(spec: SkillSpec): ReactionHandler | undefined {
    const reaction = spec.reaction;
    if (!reaction) return undefined;

    return ({ incomingDamage, impactHits, attacker, defender, random }) => {
        // A 100% chance always triggers; anything below rolls the RNG.
        if (reaction.chance !== undefined && reaction.chance < 100 && random() * 100 >= reaction.chance) {
            return null;
        }

        // Answer once per attack, or once per impact hit received (the
        // Spike Shield builds one counter per impact).
        const answers = reaction.perImpact ? Math.max(1, impactHits) : 1;
        const counter: DamageComponent[] = [];
        for (let answer = 0; answer < answers; answer++) {
            const built = reaction.counterComponents?.({ incomingDamage, attacker, defender }) ?? [];
            counter.push(...built);
        }

        return {
            damage: reaction.negate ? 0 : incomingDamage,
            counter: counter.length > 0 ? counter : undefined,
            note: reaction.negate ? 'parried!' : counter.length > 0 ? 'spiked' : undefined,
        };
    };
}

// Per character: the skill id -> piece attached by this module.
const attachedSkills = new WeakMap<Character, Map<string, ReactionHandler>>();

function attachmentsOf(character: Character): Map<string, ReactionHandler> {
    let map = attachedSkills.get(character);
    if (!map) {
        map = new Map();
        attachedSkills.set(character, map);
    }
    return map;
}

/**
 * Grants one reactive skill to a character. Idempotent: granting the
 * same skill twice attaches a single piece.
 */
export function assignReactiveSkill(character: Character, skillId: string): boolean {
    const attachments = attachmentsOf(character);
    if (attachments.has(skillId)) return true;

    const spec = specOf(skillId);
    const handler = spec ? reactionHandlerFromSpec(spec) : undefined;
    if (!handler) return false;

    addReaction(character, handler);
    attachments.set(skillId, handler);
    return true;
}

/**
 * Grants several reactive skills at once (adds without clearing).
 */
export function assignReactiveSkills(character: Character, skillIds: string[]): void {
    for (const id of skillIds) assignReactiveSkill(character, id);
}

/**
 * Removes a reactive skill from a character: only this module's piece
 * for that skill is removed, everything else stays.
 */
export function removeReactiveSkill(character: Character, skillId: string): boolean {
    const attachments = attachmentsOf(character);
    const handler = attachments.get(skillId);
    if (!handler) return false;

    attachments.delete(skillId);
    removeReaction(character, handler);
    return true;
}

/**
 * Sets the exact list of reactive skills a character carries: missing
 * ones are granted, extra ones are removed. Pieces attached by other
 * systems are left untouched.
 */
export function setReactiveSkills(character: Character, skillIds: string[]): void {
    const attachments = attachmentsOf(character);

    for (const id of Array.from(attachments.keys())) {
        if (skillIds.indexOf(id) !== -1) continue;
        const handler = attachments.get(id);
        if (handler) {
            attachments.delete(id);
            removeReaction(character, handler);
        }
    }

    for (const id of skillIds) assignReactiveSkill(character, id);
}
