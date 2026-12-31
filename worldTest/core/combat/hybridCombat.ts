import type { Character, IntervalDamageResolver, Inventory, Item } from '../../../src';
import { applyDamage, applyRegen, resetVitals, tickBarrier } from '../../../src';
import { isConsumableItem } from '../types/items';
import type { WorldItem } from '../types/items';
import { intervalDamageResolver } from '../damage/general';
import { isWeaponEquipmentType } from '../types/equipment';
import { intervalFromSpeed } from '../config/speed';
import { MANA } from '../config/mana';
import { planAutoAction } from './autoSkills';
import {
    effectiveRangeOf,
    effectiveSkillRangeOf,
    pierceLineTargets,
    reachableTargets,
    rowEntriesOf,
} from './range';
import { rankSkillsForAi } from './combatAi';
import { selectBehaviorAction } from './behaviorSelector';
import type { BehaviorProfile } from './behaviors';
import type { AutoSkillCooldowns, AutoSkillMeters } from './autoSkills';
import { syncAuras } from './aura';
import { pickSkillTargets } from './autoSkills';
import { resolveSkillEffect } from './skillEffects';
import { consumeFaintTurn } from './fatigue';
import { consumeStunTurn, applyStatus, clearStatuses, crewStatus } from '../statuses';
import { equipInto, equippedItemsOf, unequipSlot } from '../equipment/loadout';
import { canAffordSkill, effectiveManaCostOf, hpCostOf } from './skillGating';
import { OBJECTS_SKILL_ID, battleSkillSpecs } from '../skills';
import type { SkillSpec } from '../skills';
import { hasPassive, specForSkill } from '../jobs/progression';
import { isAffinityAwakened, ownedAffinitySkills } from '../affinities/progression';
import type { ComponentLine } from '../damage/composer';
import type { FightDefinition } from './fightTypes';
import type { Level } from '../types/level';
import type { DamageKindTotals } from './battleTracker';
import { kindTotalsOfBreakdown } from './battleTracker';

// ---------------------------------------------------------------------------
// The hybrid combat: the tick engine of the interval battle, but the
// player's party members are manual. Automatic fighters (the farmers)
// act whenever their interval tick arrives; when a manual fighter's tick
// arrives the engine pauses and asks for a target instead. Automatic
// fighters can use their skills through the auto skill planner.
// ---------------------------------------------------------------------------

export type HybridSide = 'left' | 'right';

export type HybridCombatant = {
    character: Character;
    // Acts whenever the global tick index is a multiple of this interval.
    interval: number;
    side: HybridSide;
    // Manual fighters pause the engine and wait for resolveManual.
    manual?: boolean;
    // SKILL_SPECS the fighter may use automatically (the player's manual
    // actions stay basic attacks for now).
    skills?: SkillSpec[];
};

export type HybridTargetEffect = {
    targetId: string;
    damage: number;
    heal: number;
    // Post-mitigation damage split by kind (trackers consume it).
    byKind?: Partial<DamageKindTotals>;
    barrierAbsorbed?: number;
    lifesteal?: number;
    absorption?: number;
};

export type HybridAutoEvent = {
    kind: 'auto';
    tick: number;
    actorId: string;
    targetId: string;
    damage: number;
    // Post-mitigation damage split by kind (trackers consume it).
    damageByKind?: Partial<DamageKindTotals>;
    barrierAbsorbed?: number;
    lifesteal?: number;
    absorption?: number;
    // Counter-attack the defender answered with (basic attacks).
    reflect?: number;
    reflectByKind?: Partial<DamageKindTotals>;
    // Total healing of a skill action (0 for basic attacks).
    heal?: number;
    targetHpAfter: number;
    targetAlive: boolean;
    // Skill actions carry the spec id and every target; basic attacks
    // leave them undefined.
    skillId?: string;
    targetIds?: string[];
    // Per-target resolution of a skill action (damage, heal, kind).
    effects?: HybridTargetEffect[];
    // Enemies that died from this action (kill attribution for XP).
    kills?: { targetId: string; killerId: string }[];
    // Affinity XP accumulated by the actor from casting this skill.
    affinityXpGained?: number;
    note?: string;
};

export type HybridManualEvent = {
    kind: 'manual';
    tick: number;
    actorId: string;
    // Enemy ids the player may target right now.
    targets: string[];
    // SKILL_SPECS the player may cast instead of a basic attack.
    skills?: string[];
};

export type HybridEndEvent = {
    kind: 'end';
    winner: HybridSide | 'draw';
    ticks: number;
};

export type HybridEvent = HybridAutoEvent | HybridManualEvent | HybridEndEvent;

type HybridBuildSession = {
    availableSkillIds(character: Character): string[];
    team: {
        getCharacter(id: string): Character | undefined;
        getAll(): Character[];
        inventory?: Inventory;
    };
    roster: { character(id: string): Character | undefined };
    findNpc(id: string): { character: Character } | undefined;
};

export type HybridCombatOptions = {
    maxTicks?: number;
    // Explicit left-side party. Travel missions pass their MissionParty
    // characters here; world fights omit it and use the active team.
    party?: Character[];
    // Shared party inventory used by the Objects consumable command.
    inventory?: Inventory;
    // Mission fights carry the party's mana between battles; world fights
    // keep the classic start-of-battle refill.
    preserveMana?: boolean;
    // Conceptual level (1..100) of the mission launching this fight,
    // passed to `fight.enemies(missionLevel)` so generated foes scale to it.
    missionLevel?: Level;
    // Injectable random source for deterministic tests.
    random?: () => number;
    // Delegates the damage math of every basic hit (defaults to the
    // general attack resolver, so weapons with onAttack/onHit hooks work).
    damageResolver?: IntervalDamageResolver;
    // Optional observer: fires with every resolved action — the battle
    // trackers attach here.
    onAction?: (event: HybridAutoEvent) => void;
};

export class HybridCombat {
    private combatants: HybridCombatant[];
    private tick = 0;
    private maxTicks: number;
    private random: () => number;
    private damageResolver: IntervalDamageResolver;
    private onAction?: (event: HybridAutoEvent) => void;
    private inventory?: Inventory;
    // Fighters whose interval arrived on the current tick, still queued.
    private due: HybridCombatant[] = [];
    // A manual fighter waiting for the player to pick a target.
    private pendingManual: HybridCombatant | null = null;
    // Per fighter: skillId -> actions the skill stays locked.
    private cooldowns = new Map<string, AutoSkillCooldowns>();
    // Per fighter: skillId -> the current ramped chance (patience).
    private meters = new Map<string, AutoSkillMeters>();
    // Per side: skillId -> actions a sharedCooldown skill stays locked
    // for the whole side.
    private sharedCooldowns = new Map<HybridSide, AutoSkillCooldowns>();
    // Per fighter: skillId -> how many times cast in this battle (drives manaGrowth).
    private skillUses = new Map<string, Map<string, number>>();
    // Per fighter: affinity XP accumulated during this fight (transferred at battle end if alive).
    private accumulatedAffinityXp = new Map<string, number>();
    // Per fighter: tick of their last action (0 at battle start), so live
    // speed changes (Haste, Foot Shot) shift intervals dynamically.
    private lastActionTick = new Map<string, number>();
    // Combatants whose initial interval matched intervalFromSpeed(speed)
    // dynamically re-evaluate their interval from live speed; explicit
    // custom intervals (e.g. unit tests) stay fixed.
    private dynamicSpeedIds = new Set<string>();

    constructor(combatants: HybridCombatant[], options: HybridCombatOptions = {}) {
        for (const combatant of combatants) {
            if (!Number.isFinite(combatant.interval) || combatant.interval < 1) {
                throw new Error(`Invalid interval for ${combatant.character.name}: ${combatant.interval}.`);
            }
            if (combatant.interval === intervalFromSpeed(combatant.character.getStat('speed'))) {
                this.dynamicSpeedIds.add(combatant.character.id);
            }
            this.lastActionTick.set(combatant.character.id, 0);
            // Mana: world fights start at startOfBattle; mission fights
            // carry the party's current mana.
            if (!options.preserveMana) {
                const totalMana = combatant.character.stats.totalMana ?? 0;
                combatant.character.stats.mana = Math.min(totalMana, MANA.startOfBattle);
            }
            resetVitals(combatant.character);
        }
        this.combatants = combatants;
        this.maxTicks = options.maxTicks ?? 3000;
        this.random = options.random ?? Math.random;
        this.damageResolver = options.damageResolver ?? intervalDamageResolver;
        this.onAction = options.onAction;
        this.inventory = options.inventory;
        // Passive skills apply their battle-start effects AFTER the
        // combatants are assigned, so team-aware passives (Crew) can see
        // both sides. X-mastery passives check their equipment requirement
        // here and only then add their permanent battle status.
        for (const combatant of this.combatants) {
            for (const spec of combatant.skills ?? []) {
                if (!spec.passive) continue;
                if (spec.statusOnSelf) {
                    applyStatus(combatant.character, spec.statusOnSelf);
                }
                if (spec.mastery) {
                    const equippedWeaponTypes = equippedItemsOf(combatant.character)
                        .map((item) => item.definition.equipmentType)
                        .filter((weaponType): weaponType is NonNullable<typeof weaponType> => Boolean(weaponType));
                    const fits = !spec.mastery.weaponType ||
                        (equippedWeaponTypes as string[]).indexOf(spec.mastery.weaponType) !== -1;
                    if (fits && spec.mastery.status) {
                        applyStatus(combatant.character, spec.mastery.status);
                    }
                }
            }
        }
        // Team auras and crew bonuses apply from the first action on.
        this.syncAllAuras();
    }

    /** Applies/removes aura effects on both sides (cheap, idempotent). */
    private syncAllAuras(): void {
        syncAuras(this.combatants.filter((entry) => entry.side === 'left').map((entry) => entry.character));
        syncAuras(this.combatants.filter((entry) => entry.side === 'right').map((entry) => entry.character));
        this.syncCrew();
    }

    /**
     * Crew aura: every living teammate carrying the Crew passive in any of
     * the four passive places (held job ladder, second job ladder, passive
     * slot 1, passive slot 2) receives a "Crew X" attack status, where
     * X = living members of the crew job (the Pirates) on that side. The
     * status is rebuilt when membership or the count changes.
     */
    private syncCrew(): void {
        for (const side of ['left', 'right'] as HybridSide[]) {
            const living = this.combatants.filter(
                (entry) => entry.side === side && entry.character.stats.hp > 0,
            );
            const crewMembers = living.filter((entry) => hasPassive(entry.character, 'crew'));
            // Clear previous Crew statuses first: membership can change.
            for (const member of living) {
                for (const status of Array.from(member.character.statusManager.statuses.values())) {
                    if (status.definition.name === 'Crew') {
                        member.character.statusManager.removeStatusInstance(status.id);
                    }
                }
            }
            if (crewMembers.length === 0) continue;
            let config: { jobId: string; attackPerMember: number } = { jobId: 'pirate', attackPerMember: 3 };
            for (const member of living) {
                for (const spec of member.skills ?? []) {
                    if (spec.id === 'crew' && spec.crew) config = spec.crew;
                }
            }
            const pirates = living.filter((entry) => entry.character.jobId === config.jobId).length;
            if (pirates <= 0) continue;
            for (const member of crewMembers) {
                applyStatus(member.character, crewStatus(pirates, config.attackPerMember));
            }
        }
    }

    /** Battle-scoped state cleanup and equipment restoration registry. */
    private restoreCallbacks: Array<() => void> = [];
    private disposed = false;

    /** Registers a battle-end restoration (e.g. a disarmed weapon). */
    registerBattleRestore(callback: () => void): void {
        this.restoreCallbacks.push(callback);
    }

    /**
     * Ends the battle's transient state: clears statuses (keeping
     * persistent ones) and restores detached equipment. Idempotent; every
     * battle driver must call it exactly once.
     */
    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        for (const combatant of this.combatants) {
            clearStatuses(combatant.character, { keepPersistent: true });
        }
        const callbacks = this.restoreCallbacks;
        this.restoreCallbacks = [];
        for (const callback of callbacks) callback();
    }

    /**
     * Weapon Disarm: detaches the target's primary weapon for the rest of
     * the battle and records its restoration. The item never reaches the
     * inventory; ownership counts stay untouched.
     */
    private disarmWeapons(targets: Character[]): void {
        for (const target of targets) {
            const weapon = this.primaryWeaponOf(target);
            if (!weapon) continue;
            const result = unequipSlot(target, 'hand', weapon.index);
            if (!result.ok) continue;
            for (const removed of result.removed) {
                this.registerBattleRestore(() => {
                    equipInto(target, 'hand', removed);
                });
            }
        }
    }

    /** The first wielded weapon in the hand slot. */
    private primaryWeaponOf(character: Character): { item: Item; index: number } | undefined {
        const items = character.loadout?.items.hand ?? [];
        for (let index = 0; index < items.length; index++) {
            const item = items[index];
            if (isWeaponEquipmentType(item.definition.equipmentType)) {
                return { item, index };
            }
        }
        return undefined;
    }

    allCombatants(): HybridCombatant[] {
        return [...this.combatants];
    }

    private alive(side: HybridSide): HybridCombatant[] {
        return this.combatants.filter(
            (combatant) => combatant.side === side && combatant.character.stats.hp > 0,
        );
    }

    private winner(): HybridSide | 'draw' | null {
        const left = this.alive('left').length;
        const right = this.alive('right').length;
        if (left === 0 && right === 0) return 'draw';
        if (left === 0) return 'right';
        if (right === 0) return 'left';
        return null;
    }

    private alliesOf(actor: HybridCombatant): HybridCombatant[] {
        return this.alive(actor.side);
    }

    private enemiesOf(actor: HybridCombatant): HybridCombatant[] {
        return this.alive(actor.side === 'left' ? 'right' : 'left');
    }

    private cooldownsOf(id: string): AutoSkillCooldowns {
        let map = this.cooldowns.get(id);
        if (!map) {
            map = new Map();
            this.cooldowns.set(id, map);
        }
        return map;
    }

    private metersOf(id: string): AutoSkillMeters {
        let map = this.meters.get(id);
        if (!map) {
            map = new Map();
            this.meters.set(id, map);
        }
        return map;
    }

    private sharedCooldownsOf(side: HybridSide): AutoSkillCooldowns {
        let map = this.sharedCooldowns.get(side);
        if (!map) {
            map = new Map();
            this.sharedCooldowns.set(side, map);
        }
        return map;
    }

    private manualEvent(actor: HybridCombatant): HybridManualEvent {
        return {
            kind: 'manual',
            tick: this.tick,
            actorId: actor.character.id,
            targets: this.enemiesOf(actor).map((entry) => entry.character.id),
            skills: this.skillsOf(actor).map((spec) => spec.id),
        };
    }

    /**
     * The skills a fighter knows right now: its base kit plus the
     * skills granted by its live statuses (Open Gate unlocks Fire
     * Breath), hiding activation skills whose status is already active.
     * Mana is NOT filtered here: the manual prompt lists every skill
     * and lets the UI disable the unaffordable ones (they stay visible
     * instead of disappearing).
     */
    private skillsOf(actor: HybridCombatant): SkillSpec[] {
        const base = actor.skills ?? [];
        if (!isAffinityAwakened(actor.character)) {
            return battleSkillSpecs(actor.character, base);
        }
        const awakenedSpecs = ownedAffinitySkills(actor.character)
            .map((id) => specForSkill(actor.character, id))
            .filter((spec): spec is SkillSpec => Boolean(spec));
        return battleSkillSpecs(actor.character, [...base, ...awakenedSpecs]);
    }

    /** Snapshot of affinity XP accumulated per actor during this battle. */
    affinityXpSnapshot(): Record<string, number> {
        return Object.fromEntries(this.accumulatedAffinityXp.entries());
    }

    private recordAffinityXp(actorId: string, amount: number): void {
        if (!(amount > 0)) return;
        this.accumulatedAffinityXp.set(
            actorId,
            (this.accumulatedAffinityXp.get(actorId) ?? 0) + amount,
        );
    }

    /** How many times a fighter has already cast a given skill in this battle. */
    skillUsesOf(actorId: string, skillId: string): number {
        return this.skillUses.get(actorId)?.get(skillId) ?? 0;
    }

    private recordSkillUse(actorId: string, skillId: string): void {
        let map = this.skillUses.get(actorId);
        if (!map) {
            map = new Map();
            this.skillUses.set(actorId, map);
        }
        map.set(skillId, (map.get(skillId) ?? 0) + 1);
    }

    /** The skills the fighter can pay for right now (auto planner):
     *  escalated mana, hp share and the shield requirement all count. */
    private affordableSkillsOf(actor: HybridCombatant): SkillSpec[] {
        return this.skillsOf(actor).filter((spec) =>
            canAffordSkill(spec, actor.character, this.skillUsesOf(actor.character.id, spec.id)),
        );
    }

    /**
     * Advances the battle to the next event: one automatic action (a
     * skill or an attack), a manual prompt (the engine pauses until
     * resolveManual answers it), or the end of the battle.
     */
    next(): HybridEvent {
        const finished = this.winner();
        if (finished) return { kind: 'end', winner: finished, ticks: this.tick };

        if (this.pendingManual) {
            if (this.pendingManual.character.stats.hp <= 0) {
                this.pendingManual = null;
                return this.next();
            }
            return this.manualEvent(this.pendingManual);
        }

        // Find the next tick with at least one due fighter (skipping
        // empty ticks).
        while (this.due.length === 0) {
            this.tick++;
            if (this.tick > this.maxTicks) {
                return { kind: 'end', winner: 'draw', ticks: this.tick };
            }
            const ended = this.winner();
            if (ended) return { kind: 'end', winner: ended, ticks: this.tick };
            this.due = this.combatants
                .filter((combatant) => {
                    if (combatant.character.stats.hp <= 0) return false;
                    const last = this.lastActionTick.get(combatant.character.id) ?? 0;
                    return this.tick - last >= this.currentIntervalOf(combatant);
                })
                .sort((a, b) =>
                    this.currentIntervalOf(a) - this.currentIntervalOf(b) ||
                    a.character.id.localeCompare(b.character.id));
        }

        const actor = this.due.shift() as HybridCombatant;
        if (actor.character.stats.hp <= 0) return this.next();
        this.lastActionTick.set(actor.character.id, this.tick);

        const event = this.actOnce(actor);
        if (!event) return this.next();
        return event;
    }

    private currentIntervalOf(combatant: HybridCombatant): number {
        if (!this.dynamicSpeedIds.has(combatant.character.id)) {
            return combatant.interval;
        }
        const live = intervalFromSpeed(combatant.character.getStat('speed'));
        combatant.interval = live;
        return live;
    }

    /**
     * The battle's winner once a side is wiped: 'left', 'right' or
     * 'draw'. Null while both sides still stand.
     */
    winnerOrNull(): HybridSide | 'draw' | null {
        return this.winner();
    }

    /** Whether a manual prompt is waiting for the player's answer. */
    hasPendingManual(): boolean {
        return this.pendingManual !== null;
    }

    /**
     * Resolves exactly ONE action of the given fighter (the Pokémon-
     * style step): the turn-start regen, the faint skip, and then
     * either the manual prompt (the player answers resolveManual /
     * resolveManualSkill) or the planned automatic action. Returns null
     * when the fighter is missing, dead or fainted — the caller steps
     * to the next actor. The tick-based next() stays available for the
     * auto battles.
     */
    resolveAction(actorId: string): HybridAutoEvent | HybridManualEvent | null {
        const actor = this.combatants.find((entry) => entry.character.id === actorId);
        if (!actor || actor.character.stats.hp <= 0) return null;
        return this.actOnce(actor);
    }

    /**
     * One fighter's action, shared by the tick loop and the step API:
     * the mana regen, the faint gate, and the manual prompt or the
     * planned automatic action.
     */
    private actOnce(actor: HybridCombatant): HybridAutoEvent | HybridManualEvent | null {
        // Read the faint gate BEFORE the on_turn trigger: the trigger is
        // what advances a faint's duration, so checking first is what
        // makes a 2-turn faint skip exactly two actions.
        const fainted = consumeFaintTurn(actor.character);
        // Per-owner turn moment: statuses written for `on_turn`
        // (Defence Stand, Foot Shot, Impetu...) apply their stats and
        // decay here, like they do in the interval engine.
        actor.character.statusManager.trigger('on_turn');
        if (fainted) return null;

        // Turn start after cleanup/faint: on_turn_start statuses and the
        // regen stat. Regen also works while stunned, so it runs before
        // the stun gate below.
        actor.character.statusManager.trigger('on_turn_start');
        applyRegen(actor.character);

        // Stunned fighters lose this action too (the stun is consumed).
        if (consumeStunTurn(actor.character)) return null;

        // Turn start: the fighter regains mana (capped at the pool).
        // Skipped turns (faint/stun) do not regenerate.
        const totalMana = actor.character.stats.totalMana ?? 0;
        const baseManaRegen = actor.character.stats.manaRegen ?? 0;
        const manaGain = Math.max(0, baseManaRegen > 0 ? actor.character.getStat('manaRegen') : MANA.regenPerTurn);
        actor.character.stats.mana = Math.min(totalMana, (actor.character.stats.mana ?? 0) + manaGain);

        if (actor.manual) {
            this.pendingManual = actor;
            return this.manualEvent(actor);
        }

        // Automatic fighter: the skill planner decides (skills first,
        // basic attack as the fallback). Unaffordable skills never
        // reach the planner: it may only pick what the fighter can pay.
        const allies = this.alliesOf(actor).map((entry) => entry.character);
        const enemies = this.enemiesOf(actor).map((entry) => entry.character);
        const available = this.affordableSkillsOf(actor).filter((spec) => !spec.consumableCommand);
        const ai = actor.character.ai;
        const aiProfile = ai && ai.behaviors && ai.behaviors.length > 0 ? {
            id: ai.id,
            label: ai.role,
            behaviors: ai.behaviors,
        } as unknown as BehaviorProfile : undefined;
        const preferred = aiProfile ?
            selectBehaviorAction(aiProfile, actor.character, allies, enemies, available) :
            undefined;
        if (preferred?.kind === 'attack') {
            const reachable = reachableTargets(effectiveRangeOf(actor.character), rowEntriesOf(enemies));
            const target = this.enemiesOf(actor).find(
                (entry) =>
                    entry.character.id === preferred.targetId &&
                    (reachable.length === 0 || reachable.some((allowed) => allowed.id === entry.character.id)),
            );
            if (target) return this.performAttack(actor, target);
        }
        if (preferred?.kind === 'skill') {
            const cooldownMap = preferred.spec.auto?.sharedCooldown ?
                this.sharedCooldownsOf(actor.side) :
                this.cooldownsOf(actor.character.id);
            const remainingCd = cooldownMap.get(preferred.spec.id) ?? 0;
            if (remainingCd > 0) {
                cooldownMap.set(preferred.spec.id, remainingCd - 1);
            } else {
                const lock = preferred.spec.auto?.cooldownActions ?? 0;
                if (lock > 0) cooldownMap.set(preferred.spec.id, lock);
                return this.performSkill(actor, preferred.spec, preferred.targetIds);
            }
        }
        const skills = preferred?.kind === 'skill' ?
            [preferred.spec, ...available.filter((spec) => spec.id !== preferred.spec.id)] :
            ai ?
                rankSkillsForAi(ai, available, allies, enemies) :
                available;
        const plan = planAutoAction({
            actor: actor.character,
            allies,
            enemies,
            skills,
            cooldowns: this.cooldownsOf(actor.character.id),
            meters: this.metersOf(actor.character.id),
            sharedCooldowns: this.sharedCooldownsOf(actor.side),
            random: this.random,
        });

        if (plan.kind === 'attack') {
            const target = this.enemiesOf(actor).find(
                (entry) => entry.character.id === plan.targetId,
            );
            if (!target) return null;
            return this.performAttack(actor, target);
        }
        const targetIds = preferred?.kind === 'skill' && plan.spec.id === preferred.spec.id ?
            preferred.targetIds :
            plan.targetIds;
        return this.performSkill(actor, plan.spec, targetIds);
    }

    /**
     * The player answered the pending manual prompt: attack the target.
     * Returns the resolved attack event (null when no prompt was pending
     * or the target is invalid).
     */
    resolveManual(targetId: string): HybridAutoEvent | null {
        if (!this.pendingManual) return null;
        const actor = this.pendingManual;
        const enemies = this.enemiesOf(actor);
        const reachable = reachableTargets(
            effectiveRangeOf(actor.character),
            rowEntriesOf(enemies.map((entry) => entry.character)),
        );
        const target = enemies.find(
            (entry) =>
                entry.character.id === targetId &&
                (reachable.length === 0 || reachable.some((allowed) => allowed.id === entry.character.id)),
        );
        if (!target) return null;
        this.pendingManual = null;
        return this.performAttack(actor, target);
    }

    /**
     * The player answered the pending manual prompt: cast one of the
     * fighter's skills. Without targetIds the engine plans the targets
     * itself (the spec's targeting); with them, the player's picks are
     * used (single or multi-target skills). Manual skill use ignores
     * auto policies and cooldowns: the player decides.
     */
    resolveManualSkill(skillId: string, targetIds?: string | string[]): HybridAutoEvent | null {
        if (!this.pendingManual) return null;
        const actor = this.pendingManual;
        const spec = this.skillsOf(actor).find((entry) => entry.id === skillId);
        if (!spec || spec.consumableCommand) return null;
        // The fighter must be able to use the skill: mana, hp share and
        // the shield requirement (the UI disables it; this keeps the
        // engine honest regardless).
        if (!canAffordSkill(spec, actor.character, this.skillUsesOf(actor.character.id, spec.id))) return null;
        const enemyChars = this.enemiesOf(actor).map((entry) => entry.character);
        const enemyRows = rowEntriesOf(enemyChars);
        let picked: string[] = [];
        if (targetIds !== undefined) {
            const ids = Array.isArray(targetIds) ? targetIds : [targetIds];
            // Every pick must be a living fighter of this battle.
            const allValid = ids.every((id) => this.combatants.some(
                (entry) => entry.character.id === id && entry.character.stats.hp > 0,
            ));
            if (!allValid) return null;
            if (spec.targeting === 'ENEMY') {
                const reachable = reachableTargets(effectiveSkillRangeOf(spec, actor.character), enemyRows);
                const reachableSet = new Set(reachable.map((entry) => entry.id));
                if (spec.pierceLine) {
                    if (!ids[0] || (reachableSet.size > 0 && !reachableSet.has(ids[0]))) return null;
                    picked = pierceLineTargets(ids[0], enemyRows).map((entry) => entry.id);
                } else {
                    if (reachableSet.size > 0 && !ids.every((id) => reachableSet.has(id))) return null;
                    picked = ids;
                }
            } else {
                picked = ids;
            }
        } else {
            picked = pickSkillTargets(
                spec,
                actor.character,
                this.alliesOf(actor).map((entry) => entry.character),
                enemyChars,
                this.random,
            );
        }
        this.pendingManual = null;
        return this.performSkill(actor, spec, picked);
    }

    /**
     * The player answered the pending manual prompt via the `Objects` skill:
     * consume one item of type consumable from the shared party inventory
     * against any single living target (ally or enemy).
     */
    resolveManualItem(itemId: string, targetId: string): HybridAutoEvent | null {
        if (!this.pendingManual || !this.inventory) return null;
        const actor = this.pendingManual;
        const hasObjects = this.skillsOf(actor).some((entry) => Boolean(entry.consumableCommand));
        if (!hasObjects) return null;

        const target = this.combatants.find(
            (entry) => entry.character.id === targetId && entry.character.stats.hp > 0,
        );
        if (!target) return null;

        const slot = this.inventory.getItemSlotByItemId(itemId);
        if (!slot || slot.quantity <= 0) return null;
        const worldItem = slot.item as WorldItem;
        if (!isConsumableItem(worldItem)) return null;

        const hpBefore = target.character.stats.hp;
        const consumed = this.inventory.useItem(itemId, target.character);
        if (!consumed) return null;

        const hpDelta = target.character.stats.hp - hpBefore;
        const heal = hpDelta > 0 ? Math.round(hpDelta) : 0;
        const damage = hpDelta < 0 ? Math.round(-hpDelta) : 0;
        const kills = damage > 0 && target.character.stats.hp <= 0 ?
            [{ targetId: target.character.id, killerId: actor.character.id }] :
            undefined;

        this.pendingManual = null;

        for (const character of [actor.character, target.character]) {
            character.statusManager.trigger('after_turn');
        }
        this.syncAllAuras();

        const event: HybridAutoEvent = {
            kind: 'auto',
            tick: this.tick,
            actorId: actor.character.id,
            targetId: target.character.id,
            damage,
            heal,
            targetHpAfter: target.character.stats.hp,
            targetAlive: target.character.stats.hp > 0,
            skillId: OBJECTS_SKILL_ID,
            targetIds: [target.character.id],
            effects: [{
                targetId: target.character.id,
                damage,
                heal,
            }],
            kills,
            note: worldItem.name,
        };
        this.onAction?.(event);
        tickBarrier(actor.character);
        return event;
    }

    private performAttack(actor: HybridCombatant, target: HybridCombatant): HybridAutoEvent {
        const resolved = this.damageResolver(actor.character, target.character, this.random);

        const hit = applyDamage(target.character, resolved.recipe ?? {
            attacker: actor.character,
            components: [{ amount: resolved.damage, kind: 'physical', onHit: true }],
        });
        target.character.stats.isAlive = target.character.stats.hp > 0 ? 1 : 0;

        if (resolved.reflect && resolved.reflect > 0) {
            applyDamage(actor.character, resolved.reflectRecipe ?? {
                components: [{ amount: resolved.reflect, kind: 'physical' }],
            });
            actor.character.stats.isAlive = actor.character.stats.hp > 0 ? 1 : 0;
        }

        // Tick combat: after every attack both fighters run their
        // after_attack and after_turn status moments, so statuses like
        // Bleeding tick once per attack. No-op without statuses.
        for (const character of [actor.character, target.character]) {
            character.statusManager.trigger('after_attack');
            character.statusManager.trigger('after_turn');
        }
        // Someone may have fallen: aura effects follow.
        this.syncAllAuras();

        const event: HybridAutoEvent = {
            kind: 'auto',
            tick: this.tick,
            actorId: actor.character.id,
            targetId: target.character.id,
            damage: hit.hpDamage,
            damageByKind: resolved.byKind,
            barrierAbsorbed: hit.barrierAbsorbed,
            lifesteal: hit.lifestealApplied,
            absorption: hit.absorptionApplied,
            reflect: resolved.reflect,
            reflectByKind: resolved.reflectByKind,
            targetHpAfter: target.character.stats.hp,
            targetAlive: target.character.stats.hp > 0,
            note: resolved.note,
        };
        this.onAction?.(event);
        tickBarrier(actor.character);
        return event;
    }

    private performSkill(
        actor: HybridCombatant,
        spec: SkillSpec,
        targetIds: string[],
    ): HybridAutoEvent {
        // The skill spends its escalated mana on cast (free skills cost nothing),
        // then increments the fighter's per-battle cast count for manaGrowth.
        const uses = this.skillUsesOf(actor.character.id, spec.id);
        const cost = effectiveManaCostOf(spec, uses);
        if (cost > 0) {
            actor.character.stats.mana = Math.max(0, (actor.character.stats.mana ?? 0) - cost);
        }
        this.recordSkillUse(actor.character.id, spec.id);
        const affinityXpGained = spec.affinityXp && spec.affinityXp > 0 ? spec.affinityXp : 0;
        if (affinityXpGained > 0) {
            this.recordAffinityXp(actor.character.id, affinityXpGained);
        }
        // The hp share: a percent of the user's TOTAL hp, paid from its
        // current hp (at least 1 hp survives — the gate refuses the
        // cast otherwise).
        const hpShare = hpCostOf(spec, actor.character);
        if (hpShare > 0) {
            actor.character.stats.hp = Math.max(1, actor.character.stats.hp - hpShare);
            actor.character.stats.isAlive = 1;
        }

        const targets = targetIds
            .map((id) => this.combatants.find(
                (entry) => entry.character.id === id && entry.character.stats.hp > 0,
            ))
            .filter((entry): entry is HybridCombatant => Boolean(entry))
            .map((entry) => entry.character);

        const enemyIds = new Set(this.enemiesOf(actor).map((entry) => entry.character.id));
        const result = resolveSkillEffect(spec, actor.character, targets, {
            isEnemy: (character) => enemyIds.has(character.id),
            breakdown: true,
        });
        if (spec.disarmWeapon) this.disarmWeapons(targets);

        const kills: { targetId: string; killerId: string }[] = [];
        for (const effect of result.effects) {
            if (effect.damage <= 0) continue;
            const target = this.combatants.find(
                (entry) => entry.character.id === effect.targetId,
            )?.character;
            if (target && target.stats.hp <= 0) {
                kills.push({ targetId: target.id, killerId: actor.character.id });
            }
        }

        // Skill actions run the same status moments as attacks, so
        // statuses like Bleeding keep ticking once per action.
        const involved = [actor.character, ...targets];
        for (const character of involved) {
            character.statusManager.trigger('after_attack');
            character.statusManager.trigger('after_turn');
        }
        this.syncAllAuras();

        const primary = targets[0];
        const event: HybridAutoEvent = {
            kind: 'auto',
            tick: this.tick,
            actorId: actor.character.id,
            targetId: primary?.id ?? '',
            damage: result.totalDamage,
            damageByKind: kindTotalsOfBreakdown(
                result.effects.reduce(
                    (lines: ComponentLine[], effect) => lines.concat(effect.breakdown ?? []),
                    [],
                ),
            ),
            heal: result.totalHeal,
            targetHpAfter: primary ? primary.stats.hp : 0,
            targetAlive: primary ? primary.stats.hp > 0 : false,
            skillId: spec.id,
            targetIds: targets.map((target) => target.id),
            effects: result.effects.map((effect) => ({
                targetId: effect.targetId,
                damage: effect.damage,
                heal: effect.heal,
                byKind: kindTotalsOfBreakdown(effect.breakdown ?? []),
                barrierAbsorbed: effect.barrierAbsorbed,
                lifesteal: effect.lifesteal,
                absorption: effect.absorption,
            })),
            kills: kills.length > 0 ? kills : undefined,
            affinityXpGained: affinityXpGained > 0 ? affinityXpGained : undefined,
            note: spec.name,
        };
        this.onAction?.(event);
        tickBarrier(actor.character);
        return event;
    }
}

// A hybrid battle ready to run plus its fighter lists (for the UI and
// for settling kills/XP afterwards).
export type HybridSetup = {
    combat: HybridCombat;
    allies: Character[];
    enemies: Character[];
};

/** The SkillSpecs a character knows (own skills plus job-ladder skills at
 *  their current level). Passives are included: the engine applies their
 *  battle-start statuses and the menus filter them out. */
function skillSpecsOf(session: HybridBuildSession, character: Character): SkillSpec[] {
    const specs: SkillSpec[] = [];
    for (const id of session.availableSkillIds(character)) {
        const spec = specForSkill(character, id);
        if (spec) specs.push(spec);
    }
    return specs;
}

/**
 * Builds a fight's hybrid battle. By default the player's party members
 * are manual (the player picks their targets) and the fight's roster
 * allies (allyIds) and generated allies fight automatically. When the
 * fight declares a manualId, the player controls that character instead
 * and their own party stays out of the battle.
 */
export function buildHybridCombat(
    session: HybridBuildSession,
    fight: FightDefinition,
    options: HybridCombatOptions = {},
): HybridSetup {
    const left: HybridCombatant[] = [];
    const allies: Character[] = [];

    if (fight.manualId) {
        const manual =
            session.team.getCharacter(fight.manualId) ??
            session.roster.character(fight.manualId) ??
            session.findNpc(fight.manualId)?.character;
        if (manual) {
            left.push({
                character: manual,
                interval: intervalFromSpeed(manual.getStat('speed')),
                side: 'left',
                manual: true,
                skills: skillSpecsOf(session, manual),
            });
            allies.push(manual);
        }
    } else {
        for (const member of options.party ?? session.team.getAll()) {
            const isAutonomousNpc =
                member.missionRole === 'missionNpc' || member.missionRole === 'escort';
            left.push({
                character: member,
                interval: intervalFromSpeed(member.getStat('speed')),
                side: 'left',
                manual: !isAutonomousNpc,
                skills: skillSpecsOf(session, member),
            });
            allies.push(member);
        }
    }
    for (const id of fight.allyIds ?? []) {
        const ally = session.roster.character(id);
        if (ally) {
            left.push({
                character: ally,
                interval: intervalFromSpeed(ally.getStat('speed')),
                side: 'left',
                skills: skillSpecsOf(session, ally),
            });
            allies.push(ally);
        }
    }
    for (const ally of fight.allies?.() ?? []) {
        left.push({
            character: ally,
            interval: intervalFromSpeed(ally.getStat('speed')),
            side: 'left',
            skills: skillSpecsOf(session, ally),
        });
        allies.push(ally);
    }

    // The enemies: the camp's own people when the fight names them
    // (the sparring matches), otherwise the generated roster.
    const namedEnemies = (fight.enemyIds ?? [])
        .map((id) => session.findNpc(id)?.character)
        .filter((character): character is Character => Boolean(character));
    const enemyPool = namedEnemies.length > 0 ? namedEnemies : fight.enemies(options.missionLevel);
    const right: HybridCombatant[] = enemyPool.map((enemy) => ({
        character: enemy,
        interval: intervalFromSpeed(enemy.getStat('speed')),
        side: 'right',
        skills: skillSpecsOf(session, enemy),
    }));

    return {
        combat: new HybridCombat([...left, ...right], {
            ...options,
            inventory: options.inventory ?? session.team.inventory,
        }),
        allies,
        enemies: enemyPool,
    };
}
