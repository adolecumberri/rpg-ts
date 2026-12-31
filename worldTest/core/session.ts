import { Character, Item, Stats, Team } from '../../src';
import type { EquipmentSlot } from './types/equipment';
import { PLACES, PLACES_BY_ID, createInitialMissions, createInitialWorld } from './world';
import { applyItemOnCharacter } from './inventory';
import { grantCombatXp, grantMissionXp } from './xp/xpSystem';
import { MISSION_TYPE } from './xp/xpConfig';
import { MIN_LEVEL, clampLevel } from './types/level';
import type { Level } from './types/level';
import type { SaveData } from './save/saveData';
import { exportSessionSave, restoreSessionSave } from './save/sessionSave';
import type { SessionSavePeer } from './save/sessionSave';
import { DEFAULT_ITEM_TABLE } from './items';
import { LootRoller } from './loot/lootRoller';
import type { LootDrop } from './loot/lootRoller';
import type { DropTable } from './loot/dropTable';
import { EncounterTracker } from './encounters/encounterTracker';
import { SPECIAL_ENCOUNTERS, buildSpecialNpc } from './encounters/specialEncounter';
import { defaultSkillIds, skillIdsOf } from './skills';
import { clearStatuses } from './statuses';
import { restCharacters } from './combat/rest';
import {
    applyGrowthLevels,
    syncCharacterPosition,
} from './jobs';
import { grantCrewJobXp, heldJobsOf, ownedJobSkills, secondaryJobSkillsOf } from './jobs/progression';
import {
    affinityActivationSkillId,
    grantAffinityXp as applyAffinityXp,
    ownedAffinitySkills,
    settleBattleAffinityXp,
} from './affinities/progression';
import type { BattleReport, BattleTracker } from './combat/battleTracker';
import {
    equipFromInventory,
    equippedItemsOf,
    unequipToInventory,
} from './equipment/loadout';
import type { EquipResult, UnequipResult } from './equipment/loadout';
import { SkillTree } from './skillTree/skillTree';
import { createCompanionTree, createHeroTree } from './skillTree/trees';
import { LEVEL_CAP } from './config/growth';
import { Roster } from './roster';
import { ROSTER } from './config/roster';
import { addItemCapped, canAddItem } from './inventory';
import { MissionManager } from './missions';
import type { Mission, MissionRunner, MissionStep } from './missions';
import { START_CONFIG } from './config/start_config';
import { ACTS } from './config/acts';
import { CHATS } from './config/chats';
import { getFight } from './config/fights';
import type { FightDefinition } from './config/fights';
import type { PlaceId } from './constants/placeIds';
import { ShopService } from './shopService';
import { TransportMissionService } from './missions/transport/service';
import type {
    TransportCargoState,
    TransportDeliveryGrade,
    TransportOutcome,
} from './missions/transport/types';
import { ReprisalRegistry } from './missions/transport/reprisal';
import { MissionParty } from './missions/transport/party';
import type { MissionPartyMember, MissionPartyOwner } from './missions/transport/party';
import { buildTransportCrew } from './missions/transport/crew';
import { TravelEncounterPicker } from './missions/transport/encounterBag';
import type { MarbleBagTierSnapshot, TravelBagTier, TravelEncounterRarity } from './missions/transport/encounterBag';
import type { TravelEventDefinition } from './missions/transport/events';
import { TRAVEL_EVENTS } from './constants/travelEvents';
import { TRAVEL_ENCOUNTER_RATIOS } from './config/travelEncounter';
import type { TravelEncounterRatios } from './config/travelEncounter';
import { settleMissionBattle } from './missions/transport/settlement';
import { choiceFlagKey } from './missions/transport/choiceDiscovery';
import type { ChoiceKnowledgeLevel } from './missions/transport/choiceDiscovery';
import { generatedFight } from './generators/battleGenerator';
import { registerGeneratedFight } from './config/generatedFights';
import { TRANSPORT_MISSIONS } from './constants/transportMissions';
import { GameCalendar, seasonNameForMonth } from './calendar';
import { FlagRegistry } from './flagRegistry';
import { JobService } from './jobService';
import { FLAGS } from './constants/storyFlags';
import { StoryEngine, evaluateStoryCondition } from './story';
import type { ActDefinition, StoryCondition, StoryContext, StoryEffect } from './story';
import { MessageQueue } from './messages';
import type { DialogueLine } from './dialogue';
import type { NPC, Place, ShopEntry, Result } from './types';
import { JobsId } from './types/jobs';

export type CombatEndContext = {
    npc?: NPC;
    placeId: string;
    // Which ally landed the killing blow on each defeated enemy.
    kills?: { enemyId: string; killerId: string }[];
    // Extra allies that fought beyond the active party (roster
    // characters that joined a hybrid battle). They earn XP and keep
    // their battle damage, exactly like party members.
    fighters?: Character[];
    // The allies that actually fought in the battle (hybrid battles
    // pass this: a manualId fight leaves the player's party out, so it
    // earns nothing). Defaults to the active party.
    participants?: Character[];
    // Where a defeat returns the party (reprisal battles override the
    // act-start teleport).
    returnPlaceId?: string;
    // When the battle came from a FIGHTS constant: the fight that was
    // fought and the mission that triggered it (outcome hooks run).
    fightId?: string;
    // The definition that was actually fought. Hybrid battle tests and
    // future content can pass a local definition that is not in FIGHTS.
    fight?: FightDefinition;
    missionId?: string;
    // The battle tracker the fight was observed with: its report is
    // carried into the result (damage dealt/received per kind, heals,
    // kills — per fighter).
    tracker?: BattleTracker;
    // Per-fighter affinity XP accumulated during this fight; transferred
    // at battle end only to fighters who finish alive.
    affinityXp?: Readonly<Record<string, number>>;
};
export type CombatEndResult = {
    message: string;
    leveled: boolean;
    unlockedEast: boolean;
    drops: LootDrop[];
    specialSpawn?: { id: string; name: string } | null;
    // The damage report of the battle, when a tracker was attached.
    report?: BattleReport;
    // The structured victory summary (the end-of-fight modal): one row
    // per character that earned xp, with the levels it gained.
    xpRows?: { name: string; gained: number; levels: number }[];
    // Affinity XP transferred to surviving fighters at battle end.
    affinityXpRows?: { name: string; gained: number; levels: number }[];
    // Names whose job leveled into an enhancement pick.
    jobLevelUps?: string[];
    // ITEMS the fight granted (loot plus mission rewards), by name.
    itemsGained?: { name: string; quantity: number }[];
    // Gold the fight granted (npc reward plus mission rewards).
    goldGained?: number;
};

// One travel option the map renders: a hidden place is not drawn at
// all; a blocked one is drawn but explains why through `reason`.
export type TravelTarget = {
    placeId: string;
    name: string;
    regionId: string;
    hidden: boolean;
    allowed: boolean;
    reason?: string;
};

export type TransportEndCrewRow = {
    id: string;
    name: string;
    owner: MissionPartyOwner;
    hp: number;
    totalHp: number;
    alive: boolean;
};

export type TransportEndSummary = {
    missionId: string;
    title: string;
    originPlaceId: PlaceId;
    originName: string;
    destinationPlaceId: PlaceId;
    destinationName: string;
    landedPlaceId: PlaceId;
    outcome: TransportOutcome;
    grade: TransportDeliveryGrade;
    win: boolean;
    message: string;
    cargo: TransportCargoState;
    goldGained: number;
    loot: { name: string; quantity: number }[];
    skippedLoot: string[];
    xpRows: { name: string; gained: number; levels: number }[];
    jobLevelUps: string[];
    crew: TransportEndCrewRow[];
    journeyLog: string[];
};

/**
 * UI-agnostic game session. The React layer only renders what this
 * class exposes and calls its methods; no DOM/React knowledge in here.
 */
export class WorldSession {
    team: Team;
    readonly itemTable = DEFAULT_ITEM_TABLE;
    readonly reprisals = new ReprisalRegistry();
    readonly transportMissions = new TransportMissionService({
        gold: () => this.team.gold,
        spendGold: (amount) => {
            if (this.team.gold < amount) return false;
            this.team.gold -= amount;
            return true;
        },
        day: () => this.calendar.totalDays(),
        month: () => this.calendar.totalMonths(),
        hasFlag: (flag) => this.isFlagUnlocked(flag),
        onAccepted: (_instance, definition) => {
            for (const event of definition.placeEvents ?? []) {
                this.registerTravelEvent(event);
            }
        },
        onCompleted: (_instance, definition) => {
            for (const flag of definition.completionFlags ?? []) {
                this.flags.set(flag);
            }
            this.evaluateStory();
        },
        drawTravelEvent: (tier, placeId) => this.drawFromMarbleBag(tier, placeId),
        onFled: (instance, definition) => {
            const reprisal = definition.reprisal;
            const level: Level = definition.level ??
                clampLevel(Math.max(1, ...this.team.getAll().map((character) => character.experience.level)));
            const battle = reprisal ?
                registerGeneratedFight(generatedFight({
                    ...reprisal.battle,
                    level,
                    onLose: () => {
                        this.team.gold = Math.max(0, this.team.gold - 200);
                        this.currentPlaceId = reprisal.placeId;
                    },
                })) :
                undefined;
            this.reprisals.create({
                instanceId: instance.instanceId,
                placeId: reprisal?.placeId ?? definition.originPlaceId,
                battleId: battle?.id,
                createdDay: this.calendar.totalDays(),
            });
        },
        addGold: (amount) => {
            this.team.gold = Math.max(0, this.team.gold + amount);
        },
        addItem: (itemId, quantity) => {
            const item = this.itemTable.createItem(itemId);
            return item ? addItemCapped(this.team, item, quantity) : false;
        },
        guild: () => this.guildCharacters(),
    });
    readonly shops = new ShopService(() => this.team, this.itemTable);
    readonly specials = SPECIAL_ENCOUNTERS;
    readonly roster = new Roster();
    missions: MissionManager;
    private lootRoller: LootRoller;
    private encounterTracker = new EncounterTracker();
    private spawnedSpecials = new Set<string>();
    private npcs: Map<string, NPC[]>;
    private skillTrees: Map<string, SkillTree> = new Map();
    // The player's known skills: the skill ids any team or roster member
    // has learned (job level-ups and already-trained recruits). Persisted;
    // the job pages reveal names from it, combat ignores it.
    private knownSkillIds: Set<string> = new Set();
    currentPlaceId: string = START_CONFIG.startPlaceId;
    unlocked: Set<string> = new Set();
    // The story calendar: one day per travel, one day per mission.
    readonly calendar = new GameCalendar();
    // The story memory: flags that answer "did X happen?". MISSIONS
    // write here when their reward steps complete; world events can
    // write here too. Persisted with the save.
    readonly flags = new FlagRegistry();
    readonly jobs = new JobService({
        team: () => this.team,
        itemTable: this.itemTable,
        resolveCharacter: (id) => this.characterOrRoster(id),
        hasFlag: (flag) => this.hasFlag(flag),
        syncKnownSkills: () => this.syncKnownSkills(),
        registerWornItems: (character) => this.registerWornItems(character),
    });
    // Global story messages: arrival events push lines here and the web
    // shows them over everything. Not part of the save.
    readonly messages = new MessageQueue();
    // A battle an arrival event queued: it starts once the messages are
    // read. Consumed by the web; not part of the save.
    private pendingBattleRef: { fightId: string; placeId: string; missionId: string } | null = null;
    private activeTransportInstanceId: string | null = null;
    private activeTransportParty: MissionParty | null = null;
    private transportJourneyLog: string[] = [];
    private transportEndSummaryRef: TransportEndSummary | null = null;
    private missionReserved = new Set<string>();
    private travelEncounterRarity: TravelEncounterRarity = 'none';
    private lastTravelEventDefinition: TravelEventDefinition | undefined;
    readonly travelEncounterRatios: TravelEncounterRatios = TRAVEL_ENCOUNTER_RATIOS;
    readonly travelEventPicker: TravelEncounterPicker<TravelEventDefinition>;
    private readonly random: () => number;
    private pendingReprisalId: string | null = null;
    private missionBattleRequest: {
        fightId: string;
        placeId: string;
        missionTransport: boolean;
        reprisalPlaceId?: string;
    } | null = null;
    // Places the story events hid (showPlace/hidePlace effects): they
    // behave exactly like hiddenUntilFlag places until shown again.
    // Persisted with the save.
    private storyHidden = new Set<string>();
    // The story spine: the registered acts and their one-shot events,
    // re-evaluated after every session change that can move the story.
    // Persisted (armed/completed/applied) with the save.
    readonly story = new StoryEngine(
        () => this.storyContext(),
        (effect) => this.applyStoryEffectInternal(effect),
    );

    constructor(options: { random?: () => number; acts?: ActDefinition[] } = {}) {
        const initial = createInitialWorld();
        this.team = initial.team;
        this.npcs = initial.npcs;
        this.roster.load(
            initial.roster,
            initial.roster.filter((character) => this.team.getCharacter(character.id)).map((character) => character.id),
        );
        // The starting party brings its worn items into the shared
        // inventory too (the same rule every team member follows).
        for (const character of this.team.getAll()) {
            this.registerWornItems(character);
        }
        this.random = options.random ?? Math.random;
        this.travelEventPicker = new TravelEncounterPicker(
            TRAVEL_EVENTS,
            this.random,
        );
        this.lootRoller = new LootRoller(this.random);
        this.missions = new MissionManager(
            options.random ?? Math.random,
            (flags) => {
                for (const flag of flags) this.flags.set(flag);
            },
            () => this.calendar.totalDays(),
            () => this.calendar.monthIndex(),
            (flag) => this.isFlagUnlocked(flag),
        );
        for (const mission of createInitialMissions()) {
            this.missions.register(mission);
        }

        for (const mission of TRANSPORT_MISSIONS) {
            if (!PLACES_BY_ID[mission.originPlaceId] || !PLACES_BY_ID[mission.destinationPlaceId]) {
                throw new Error(`Transport mission '${mission.id}' uses an unknown place.`);
            }
            this.transportMissions.register(mission);
        }

        this.story.register(options.acts ?? ACTS);
        for (const flag of START_CONFIG.startingFlags) {
            this.flags.set(flag);
        }
        this.evaluateStory();
        this.syncKnownSkills();
    }

    // ------------------------------------------------------------------
    // The story engine: the session answers conditions and applies the
    // effects the registered acts and dialogue choices declare.
    // ------------------------------------------------------------------

    /** The live story context the engine's conditions read. */
    private storyContext(): StoryContext {
        return {
            hasFlag: (flag) => this.flags.has(flag),
            missionState: (missionId) => {
                const runner = this.missions.runner(missionId);
                if (runner) {
                    if (runner.isComplete()) return 'complete';
                    if (runner.isFailed()) return 'failed';
                    return 'active';
                }
                return this.missions.isCompleted(missionId) ? 'complete' : 'none';
            },
            day: this.calendar.totalDays(),
        };
    }

    /** Whether a story condition holds right now (dialogue gating). */
    conditionHolds(condition: StoryCondition): boolean {
        return this.storyConditionHolds(condition);
    }

    /** Whether a story condition holds right now (dialogue gating). */
    private storyConditionHolds(condition: StoryCondition): boolean {
        return evaluateStoryCondition(condition, this.storyContext());
    }

    /** The effect switch the story engine and the dialogue choices use. */
    private applyStoryEffectInternal(effect: StoryEffect): void {
        switch (effect.kind) {
            case 'setFlag':
                this.flags.set(effect.flag);
                return;
            case 'clearFlag':
                this.flags.remove(effect.flag);
                return;
            case 'pushChat': {
                const chat = CHATS[effect.chatId];
                if (chat) this.pushStoryLines(chat.lines);
                return;
            }
            case 'startMission':
                // Story-forced starts skip gates and commissions.
                this.activateMission(effect.missionId, 'player');
                return;
            case 'startFight':
                this.pendingBattleRef = {
                    fightId: effect.fightId,
                    placeId: effect.placeId,
                    missionId: effect.missionId ?? '',
                };
                return;
            case 'moveNpc':
                this.moveNpc(effect.npcId, effect.toPlaceId);
                return;
            case 'showPlace':
                this.storyHidden.delete(effect.placeId);
                return;
            case 'hidePlace':
                this.storyHidden.add(effect.placeId);
                return;
            case 'setJob':
                // The branch choice: the recruit re-jobs (bonuses applied,
                // gear the new job cannot wield returns to the inventory)
                // and receives their class weapon.
                this.assignJob(effect.characterId, effect.jobId);
                if (effect.weaponItemId) this.grantWeapon(effect.characterId, effect.weaponItemId);
                return;
            case 'addToTeam': {
                // The branch choice fills the squad with the classes the
                // player did NOT pick: the character joins the active party
                // (bringing its worn items into the shared inventory, like
                // every team member).
                const character = this.roster.character(effect.characterId);
                if (!character || this.team.getCharacter(effect.characterId)) return;
                if (!this.roster.activate(effect.characterId)) return;
                this.roster.rebuildTeam(this.team);
                this.registerWornItems(character);
                syncCharacterPosition(character);
                return;
            }
            case 'skipBattle':
                // The vote's "leave": the current wait_battle step completes
                // as a retreat, so the fight never happens.
                this.retreatMissionBattle(effect.missionId);
                return;
        }
    }

    /**
     * Completes the mission's current wait_battle step as a retreat
     * (the spectral boar vote's "leave" option). A no-op when the
     * current step is not a wait_battle or does not accept 'fled'.
     */
    private retreatMissionBattle(missionId: string): void {
        const runner = this.missions.runner(missionId);
        if (!runner || runner.isComplete() || runner.isFailed()) return;
        const step = runner.current();
        if (step?.kind !== 'wait_battle') return;
        runner.reportBattle('fled');
        this.missions.checkFinished(runner);
        if (runner.isComplete()) {
            this.revertMissionMoves(missionId);
            this.applyMissionPayouts([missionId]);
        }
    }

    /**
     * Applies one story effect (dialogue choices call this) and then
     * re-runs the story engine, so the choice's consequences (flag
     * chains, follow-up events) resolve immediately.
     */
    applyStoryEffect(effect: StoryEffect): void {
        this.applyStoryEffectInternal(effect);
        this.story.evaluate();
    }

    /**
     * Pushes story lines into the global message queue, hiding the
     * lines whose `when` condition does not hold right now.
     */
    private pushStoryLines(lines: DialogueLine[] | undefined): void {
        if (!lines || lines.length === 0) return;
        const visible = lines.filter((line) => !line.when || this.storyConditionHolds(line.when));
        if (visible.length > 0) this.messages.push(visible);
    }

    /** Re-evaluates the registered acts after a story-moving change. */
    private evaluateStory(): void {
        this.story.evaluate();
    }

    /**
     * Boots the story for a NEW game: the act-1 opening fires (the
     * captain's welcome and the branch choice). Called by the web when
     * a fresh session starts — never on load, so a saved game never
     * replays its opening.
     */
    beginStory(): void {
        this.applyStoryEffect({ kind: 'setFlag', flag: FLAGS.NEW_GAME });
        // The map is available from the start now that the sparring trail
        // is gone.
        this.applyStoryEffect({ kind: 'setFlag', flag: FLAGS.MAP_UNLOCKED });
    }

    get currentPlace(): Place {
        return PLACES_BY_ID[this.currentPlaceId];
    }

    npcsAt(placeId: string): NPC[] {
        return this.npcs.get(placeId) ?? [];
    }

    findNpc(npcId: string): NPC | undefined {
        for (const list of this.npcs.values()) {
            const found = list.find((npc) => npc.id === npcId);
            if (found) return found;
        }
        return undefined;
    }

    allNpcs(): NPC[] {
        const result: NPC[] = [];
        for (const list of this.npcs.values()) {
            result.push(...list);
        }
        return result;
    }

    victoriesAt(placeId: string): number {
        return this.encounterTracker.victoriesAt(placeId);
    }

    /**
     * The non-destructive travel gate: every lock between the current
     * place and `to`. Place-level locks always apply (they gate the
     * place itself); crossing into another region additionally needs a
     * border connection from the current place, with its own locks.
     * Shared by travel() and the map's travelTargets().
     */
    private travelGate(to: string): { ok: boolean; reason?: string } {
        const target = PLACES_BY_ID[to];
        if (!target) {
            return { ok: false, reason: 'You cannot travel there.' };
        }
        // Always allow re-entering the current location from the map so the
        // player can trigger missions anchored where they already stand.
        if (to === this.currentPlaceId) {
            return { ok: true };
        }
        // A flag opens a place whether it lives in the legacy travel set
        // or in the story memory (mission rewards and story events write
        // the registry; dev tools and old saves write the set).
        if (target.hiddenUntilFlag && !this.isFlagUnlocked(target.hiddenUntilFlag)) {
            return { ok: false, reason: 'You cannot travel there.' };
        }
        if (this.storyHidden.has(to)) {
            return { ok: false, reason: 'You cannot travel there.' };
        }
        if (target.lockedByFlag && !this.isFlagUnlocked(target.lockedByFlag)) {
            return { ok: false, reason: target.lockedMessage ?? 'The way is closed.' };
        }
        if (target.lockedByMission && !this.missionIsActive(target.lockedByMission)) {
            return { ok: false, reason: target.lockedMessage ?? 'A mission is needed to go there.' };
        }
        // Same region: any open place is a direct destination (no road
        // needed). Crossing regions needs a border connection.
        if (target.regionId !== this.currentPlace.regionId) {
            const connection = this.currentPlace.connections.find((c) => c.to === to);
            if (!connection) {
                return { ok: false, reason: 'You must cross at a border location.' };
            }
            if (connection.requiredFlag && !this.isFlagUnlocked(connection.requiredFlag)) {
                return { ok: false, reason: connection.lockedMessage ?? 'The way is closed.' };
            }
            if (connection.requiredMissionId &&
                !this.missionIsActive(connection.requiredMissionId)) {
                return { ok: false, reason: connection.lockedMessage ?? 'A mission is needed to go there.' };
            }
        }
        if (!this.missions.travelAllowedTo(to)) {
            return { ok: false, reason: 'Your mission does not lead there.' };
        }
        return { ok: true };
    }

    travel(to: string): { ok: boolean; reason?: string; note?: string; arrival?: boolean } {
        if (this.activeTransportInstanceId) {
            return { ok: false, reason: 'You are on a mission. Finish it or flee first.' };
        }
        const gate = this.travelGate(to);
        if (!gate.ok) {
            return gate;
        }

        this.currentPlaceId = to;
        // Entering the origin of an accepted transport mission starts the
        // journey. One entry fires only the FIFO head; the normal arrival
        // event is suppressed while that journey takes over.
        const transportRun = this.startTransportMissionAt(to);
        if (transportRun) this.activeTransportInstanceId = transportRun.instanceId;
        const reprisal = !transportRun ? this.reprisals.at(to) : undefined;
        if (reprisal) {
            this.pendingReprisalId = reprisal.reprisalId;
            if (reprisal.battleId) {
                this.requestMissionBattle(reprisal.battleId, to, false, to);
                this.reprisals.consume(reprisal.reprisalId);
                this.pendingReprisalId = null;
            }
        }
        // Travel to another place takes a day.
        this.calendar.advance();
        // A day passed: missions whose deadline passed fail automatically.
        const expired = this.missions.onDayPassed();
        const justCompleted = this.missions.reportArrival(to);
        if (justCompleted.length > 0) {
            for (const missionId of justCompleted) this.revertMissionMoves(missionId);
            this.applyMissionPayouts(justCompleted);
        }
        const titles = justCompleted
            .map((missionId) => this.missions.mission(missionId)?.title)
            .filter((title): title is string => Boolean(title));

        // Arrival events (story messages + queued battle) fire only
        // while the mission waits for that exact battle, so a mid-story
        // revisit never replays the opening fight.
        let arrival = false;
        const arrivalEvent = transportRun ? undefined : this.currentPlace.arrival;
        if (arrivalEvent && this.missionIsActive(arrivalEvent.missionId)) {
            const step = this.missions.runner(arrivalEvent.missionId)?.current();
            const stepBattle = step?.kind === 'wait_battle' ? step.battle : undefined;
            if (stepBattle && stepBattle.fightId === arrivalEvent.fightId) {
                const chat = CHATS[arrivalEvent.chatId];
                if (chat) this.pushStoryLines(chat.lines);
                this.pendingBattleRef = {
                    fightId: arrivalEvent.fightId,
                    placeId: to,
                    missionId: arrivalEvent.missionId,
                };
                arrival = true;
            }
        }

        this.evaluateStory();
        if (!transportRun) {
            const pick = this.travelEventPicker.pick(this.calendar.totalDays(), to);
            this.travelEncounterRarity = pick.rarity;
            this.lastTravelEventDefinition = pick.entry;
        }

        const transportTitle = transportRun ?
            (this.transportMissions.mission(transportRun.missionId)?.title ?? transportRun.missionId) :
            undefined;

        return {
            ok: true,
            note: [
                ...(expired.length > 0 ? [`Mission expired: ${expired.join(', ')}`] : []),
                ...(titles.length > 0 ? [`Mission complete: ${titles.join(', ')}`] : []),
                ...(transportTitle ? [`Mission started: ${transportTitle}`] : []),
                ...(reprisal ? ['A reprisal is waiting here.'] : []),
            ].join(' ') || undefined,
            arrival,
        };
    }

    /**
     * Every place of the world as a travel target from the current
     * position: hidden (not drawn until its flag exists), allowed (open
     * now) or blocked with the reason the map's bar explains. Same
     * region places are direct destinations; cross-region ones need the
     * border connection from the current place.
     */
    travelTargets(): TravelTarget[] {
        return PLACES.map((place) => {
            const hidden = (place.hiddenUntilFlag && !this.isFlagUnlocked(place.hiddenUntilFlag)) ||
                this.storyHidden.has(place.id);
            if (hidden) {
                return {
                    placeId: place.id,
                    name: place.name,
                    regionId: place.regionId,
                    hidden: true,
                    allowed: false,
                };
            }
            const gate = this.travelGate(place.id);
            return {
                placeId: place.id,
                name: place.name,
                regionId: place.regionId,
                hidden: false,
                allowed: gate.ok,
                reason: gate.reason,
            };
        });
    }

    /** The battle an arrival event queued (null when none is pending). */
    pendingBattle(): { fightId: string; placeId: string; missionId: string } | null {
        return this.pendingBattleRef;
    }

    /** Takes and clears the queued arrival battle (one-shot). */
    consumePendingBattle(): { fightId: string; placeId: string; missionId: string } | null {
        const battle = this.pendingBattleRef;
        this.pendingBattleRef = null;
        return battle;
    }

    /**
     * Whether the mission can be accepted right now: its requirements
     * are owned AND the commission (the gold the mission costs) can be
     * paid. The UI shows `reason` when it refuses.
     */
    missionAcceptGate(missionId: string): { ok: boolean; reason?: string } {
        const mission = this.missions.mission(missionId);
        if (!mission) return { ok: false, reason: 'Unknown mission.' };
        // Story-gated missions: the board hides them until the flags
        // exist; the gate refuses direct starts too.
        if (mission.requiredFlags && !mission.requiredFlags.every((flag) => this.isFlagUnlocked(flag))) {
            return { ok: false, reason: 'The story does not offer this yet.' };
        }
        // Seasonal missions only open during their season.
        if (
            mission.availableMonths &&
            mission.availableMonths.indexOf(this.calendar.monthIndex()) === -1
        ) {
            return {
                ok: false,
                reason: `Solo disponible en ${seasonNameForMonth(mission.availableMonths[0])}.`,
            };
        }
        const met = this.missionRequirementsMet(missionId);
        if (!met.ok) return met;
        if (mission.commission && this.team.gold < mission.commission) {
            return { ok: false, reason: `Need ${mission.commission} gold for the commission.` };
        }
        return { ok: true };
    }

    /**
     * Starts a registered mission on behalf of a character (the user's
     * party member that accepted it). Refused when its requirements
     * (gold / items owned) are not met or the commission cannot be
     * paid; the commission is spent on acceptance.
     */
    startMission(missionId: string, characterId: string = 'player'): boolean {
        const gate = this.missionAcceptGate(missionId);
        if (!gate.ok) return false;
        const mission = this.missions.mission(missionId);

        // The commission is spent the moment the mission is accepted.
        if (mission?.commission) {
            this.team.gold -= mission.commission;
        }

        const started = this.activateMission(missionId, characterId);
        if (started) this.evaluateStory();
        return started;
    }

    /**
     * Starts a registered mission without gates or commissions (the
     * story engine's startMission effect uses this): the runner starts,
     * the people travel/spawn with it, and a first dialogue step plays
     * its lines (queuing its battle once they are read).
     */
    private activateMission(missionId: string, characterId: string): boolean {
        const mission = this.missions.mission(missionId);
        const runner = this.missions.startUnchecked(missionId, characterId);
        if (!runner || !mission) return false;

        for (const move of mission.npcMoves ?? []) {
            this.moveNpc(move.npcId, move.toPlaceId);
        }
        this.applyUnitMoves(mission);
        this.applyUnitSpawns(mission);

        // A mission whose first step is a dialogue plays its lines
        // right away (the commander's orders: form your team). When
        // the dialogue also declares a battle it is queued once the
        // lines are read; otherwise the battle waits for the story
        // (the farm fight starts on arrival).
        const first = runner.current();
        if (first && first.kind === 'dialogue') {
            this.queueDialogueBeat(runner, first);
        }
        // A first wait_battle step is NOT queued here: its place offers
        // the "start the mission" option (startMissionBattle) instead.
        return true;
    }

    /**
     * One dialogue beat: push its lines through the story message box,
     * advance the runner past them, and queue its battle behind them.
     */
    private queueDialogueBeat(
        runner: MissionRunner,
        beat: Extract<MissionStep, { kind: 'dialogue' }>,
        pushLines: (lines: DialogueLine[]) => void = (lines) => this.pushStoryLines(lines),
    ): void {
        if (beat.lines && beat.lines.length > 0) {
            pushLines(beat.lines);
        }
        while (runner.current() === beat && runner.dialogueLine()) {
            runner.advanceDialogue();
        }
        if (beat.battle) {
            this.pendingBattleRef = {
                fightId: beat.battle.fightId,
                placeId: beat.battle.placeId,
                missionId: runner.missionId(),
            };
        }
    }

    /**
     * Whether the mission's current beat waits for a battle at the
     * place (the gate of its "start the mission" place option).
     */
    missionBattleReady(missionId: string, placeId: string): boolean {
        const runner = this.missions.runner(missionId);
        if (!runner || runner.isComplete() || runner.isFailed()) return false;
        const beat = runner.current();
        if (beat?.kind !== 'wait_battle' || !beat.battle) return false;
        return beat.battle.placeId === placeId;
    }

    /**
     * Every active mission whose current beat waits for a battle at the
     * place: the place page offers the fight option for each of them
     * (the sparring matches at the camp, the boar packs...).
     */
    battleReadyMissionsAt(placeId: string): { missionId: string; title: string }[] {
        const found: { missionId: string; title: string }[] = [];
        for (const runner of this.missions.activeMissions()) {
            if (runner.isComplete() || runner.isFailed()) continue;
            const beat = runner.current();
            if (beat?.kind !== 'wait_battle' || !beat.battle) continue;
            if (beat.battle.placeId !== placeId) continue;
            found.push({ missionId: runner.missionId(), title: runner.title() });
        }
        return found;
    }

    /**
     * Starts the mission's waiting battle from its place option: the
     * beat's lines go to the message box and the fight queues behind
     * them (it begins once the lines are read).
     */
    startMissionBattle(missionId: string): boolean {
        const runner = this.missions.runner(missionId);
        if (!runner || runner.isComplete() || runner.isFailed()) return false;
        const beat = runner.current();
        if (beat?.kind !== 'wait_battle' || !beat.battle) return false;
        if (beat.lines && beat.lines.length > 0) {
            this.pushStoryLines(beat.lines);
        }
        this.pendingBattleRef = {
            fightId: beat.battle.fightId,
            placeId: beat.battle.placeId,
            missionId,
        };
        return true;
    }

    /**
     * After a battle outcome advanced a mission, its next beat leads
     * the flow: a dialogue beat pushes its lines (queuing its battle
     * once they are read), a wait_battle beat queues its battle
     * straight away. Runs for every outcome — a lost sparring match
     * still leads to the next one.
     */
    private queueNextBeat(runner: MissionRunner | undefined): void {
        if (!runner || runner.isComplete() || runner.isFailed()) return;
        const beat = runner.current();
        if (!beat) return;

        if (beat.kind === 'dialogue') {
            this.queueDialogueBeat(runner, beat);
            return;
        }

        if (beat.kind === 'wait_battle' && beat.battle) {
            // No dialogue between battles: queue it right away.
            this.pendingBattleRef = {
                fightId: beat.battle.fightId,
                placeId: beat.battle.placeId,
                missionId: runner.missionId(),
            };
        }
    }

    /**
     * Whether the mission can be accepted right now: the player must
     * own its requirements (gold and/or items). Ownership is a gate —
     * nothing is consumed.
     */
    missionRequirementsMet(missionId: string): { ok: boolean; reason?: string } {
        const mission = this.missions.mission(missionId);
        if (!mission) return { ok: false, reason: 'Unknown mission.' };

        const requirements = mission.requirements;
        if (!requirements) return { ok: true };

        if (requirements.gold && this.team.gold < requirements.gold) {
            return { ok: false, reason: `Need ${requirements.gold} gold.` };
        }
        for (const entry of requirements.items ?? []) {
            const owned = this.team.inventory.getItemSlotByItemId(entry.itemId)?.totalQuantity ?? 0;
            if (owned < entry.quantity) {
                const name = this.itemTable.get(entry.itemId)?.name ?? entry.itemId;
                return { ok: false, reason: `Need ${entry.quantity}× ${name}.` };
            }
        }
        return { ok: true };
    }

    /**
     * Cancels an accepted mission: it returns to the available board,
     * the people that travelled with it move back, and its routes close.
     */
    cancelMission(missionId: string): boolean {
        const cancelled = this.missions.cancel(missionId);
        if (cancelled) {
            this.revertMissionMoves(missionId);
            // The queued arrival battle belongs to the mission: drop it.
            this.pendingBattleRef = null;
            this.evaluateStory();
        }
        return cancelled;
    }

    /** Moves a live npc from whatever place it is in to another one. */
    private moveNpc(npcId: string, toPlaceId: string): void {
        for (const [_placeId, list] of this.npcs) {
            const index = list.findIndex((npc) => npc.id === npcId);
            if (index === -1) continue;
            const [npc] = list.splice(index, 1);
            const target = this.npcs.get(toPlaceId) ?? [];
            target.push(npc);
            this.npcs.set(toPlaceId, target);
            return;
        }
    }

    /**
     * Sends the people that travelled with a mission back to their
     * homes and removes the units it generated. Runs when the mission
     * finishes for any reason (complete, failed, cancelled).
     */
    private revertMissionMoves(missionId: string): void {
        const mission = this.missions.mission(missionId);
        if (!mission) return;
        for (const move of mission.npcMoves ?? []) {
            this.moveNpc(move.npcId, move.fromPlaceId);
        }
        // Unit moves: the same number of the same group returns home.
        for (const move of mission.unitMoves ?? []) {
            const pool = (this.npcs.get(move.toPlaceId) ?? [])
                .filter((npc) => !move.group || npc.group === move.group);
            for (let index = 0; index < Math.min(move.count, pool.length); index++) {
                this.moveNpc(pool[index].id, move.fromPlaceId);
            }
        }
        // Generated units leave the world.
        for (const spawn of mission.unitSpawns ?? []) {
            const list = (this.npcs.get(spawn.placeId) ?? [])
                .filter((npc) => npc.id.indexOf(`${missionId}_unit_`) !== 0);
            this.npcs.set(spawn.placeId, list);
        }
    }

    /** Moves whole groups of people for a mission ("move X from Y to Z"). */
    private applyUnitMoves(mission: Mission): void {
        for (const move of mission.unitMoves ?? []) {
            const pool = (this.npcs.get(move.fromPlaceId) ?? [])
                .filter((npc) => !move.group || npc.group === move.group);
            for (let index = 0; index < Math.min(move.count, pool.length); index++) {
                this.moveNpc(pool[index].id, move.toPlaceId);
            }
        }
    }

    /** Generates new people for a mission ("generate X in Y place"). */
    private applyUnitSpawns(mission: Mission): void {
        for (const spawn of mission.unitSpawns ?? []) {
            const list = this.npcs.get(spawn.placeId) ?? [];
            for (let index = 0; index < spawn.count; index++) {
                const id = `${mission.id}_unit_${index}`;
                if (this.findNpc(id)) continue; // idempotent
                const character = new Character({
                    id,
                    name: spawn.name,
                    stats: new Stats(spawn.stats),
                });
                list.push({
                    id,
                    character,
                    talk: spawn.talk,
                    xpReward: 0,
                    goldReward: 0,
                    group: spawn.group,
                });
            }
            this.npcs.set(spawn.placeId, list);
        }
    }

    /**
     * Re-applies the unit spawns of every active mission (idempotent by
     * the generated ids). Called after a load, so missions that generate
     * people never lose them to a save/load.
     */
    ensureMissionUnits(): void {
        for (const runner of this.missions.activeMissions()) {
            const mission = this.missions.mission(runner.missionId());
            if (mission?.unitSpawns) this.applyUnitSpawns(mission);
        }
    }

    // ------------------------------------------------------------------
    // Precise game-state queries: content asks exactly where the game is.
    // ------------------------------------------------------------------
    missionIsActive(missionId: string): boolean {
        const runner = this.missions.runner(missionId);
        return Boolean(runner && !runner.isComplete() && !runner.isFailed());
    }

    /** Every owned character (active party + camp roster), deduplicated. */
    guildCharacters(): Character[] {
        const guild = new Map<string, Character>();
        for (const character of this.team.getAll()) guild.set(character.id, character);
        for (const character of this.roster.all()) {
            if (!guild.has(character.id)) guild.set(character.id, character);
        }
        return Array.from(guild.values());
    }

    /** Conceptual level (1..100) of a registered standard or transport mission. */
    missionLevelOf(missionId?: string): Level | undefined {
        if (!missionId) return undefined;
        return this.missions.mission(missionId)?.level ??
            this.transportMissions.mission(missionId)?.level;
    }

    /** Resolve a party member or a camp-roster character by id. */
    private characterOrRoster(id: string): Character | undefined {
        return this.team.getCharacter(id) ?? this.roster.character(id);
    }

    hasFlag(flag: string): boolean {
        return this.flags.has(flag);
    }

    /** A story flag is unlocked if either the legacy set or the registry has it. */
    isFlagUnlocked(flag: string): boolean {
        return this.unlocked.has(flag) || this.flags.has(flag);
    }

    rest(): void {
        for (const member of this.team.getAll()) {
            member.stats.hp = member.stats.totalHp;
            member.stats.isAlive = 1;
        }
    }

    /** The post-battle rule: full hp, mana drained for the next fight. */
    restAfterBattle(): void {
        restCharacters(this.team.getAll());
    }

    /** The one economy mutation: every gold change goes through here. */
    awardGold(amount: number): void {
        if (!Number.isFinite(amount) || amount === 0) return;
        this.team.gold = Math.max(0, this.team.gold + Math.trunc(amount));
    }

    /**
     * Testing shortcut: levels every party member up by `levels`
     * (clamped to the growth level cap), applying their job growth and
     * healing them to full.
     */
    train(levels: number): { message: string } {
        const summary: string[] = [];
        for (const member of this.team.getAll()) {
            const next = Math.min(LEVEL_CAP, member.experience.level + levels);
            if (next === member.experience.level) {
                summary.push(`${member.name} (max Lv ${LEVEL_CAP})`);
                continue;
            }
            const gained = next - member.experience.level;
            member.experience.level = next;
            member.experience.currentXp = 0;
            applyGrowthLevels(member, gained);
            summary.push(`${member.name} Lv ${next}`);
        }
        return { message: `💪 ${summary.join(' · ')}` };
    }

    /**
     * Adds a character to the roster (joining the active party while
     * there is room) and refreshes the team.
     */
    addRosterCharacter(character: Character): void {
        // The new UI shows the five-hole loadout: recruited people wear
        // their gear there instead of the legacy manager.
        this.roster.add(character);
        this.roster.rebuildTeam(this.team);
    }

    /**
     * Replaces the active party with the given roster ids. The squad
     * holds the player plus five more characters (six total).
     */
    setActiveParty(ids: string[]): Result<{ applied: string[]; skipped: string[] }> {
        const before = new Set(this.roster.activeIds());
        // Characters reserved by a travel mission cannot join or leave the
        // world squad until the run ends.
        this.roster.setActive(
            ids.filter((id) => !this.isOnMission(id)),
            this.squadLimit(),
        );
        this.roster.rebuildTeam(this.team);
        // A character joining the team brings the objects it wears into
        // the shared inventory (owned, marked as equipped).
        for (const id of ids) {
            if (before.has(id)) continue;
            const character = this.roster.character(id);
            if (!character) continue;
            this.registerWornItems(character);
            syncCharacterPosition(character);
        }
        const names = this.team.getAll().map((character) => character.name).join(', ');
        const applied = this.team.getAll().map((character) => character.id);
        const skipped = ids.filter((id) => applied.indexOf(id) === -1);
        const ok = this.team.count() > 0;
        return {
            ok,
            message: names ? `Active party: ${names}` : 'Active party is empty.',
            reason: ok ? undefined : 'Active party is empty.',
            value: ok ? { applied, skipped } : undefined,
        };
    }

    /**
     * Registers a character's worn items into the shared inventory as
     * owned copies (the equipped one is marked, a spare bag copy
     * absorbs it, and unknown items join when the bag can hold them).
     */
    private registerWornItems(character: Character): void {
        for (const worn of equippedItemsOf(character)) {
            const slot = this.team.inventory.getItemSlotByItemId(worn.id);
            if (!slot) {
                if (!canAddItem(this.team, worn)) continue;
                this.team.inventory.addItem(new Item(worn.definition), 1);
                this.team.inventory.consumeAvailable(worn.id, 1);
            } else if (slot.quantity > 0) {
                // Already owned: one available copy becomes equipped.
                this.team.inventory.consumeAvailable(worn.id, 1);
            }
        }
    }

    /**
     * How many characters the party may hold: the six-person squad.
     */
    squadLimit(): number {
        return ROSTER.maxActiveParty;
    }

    removeRosterCharacter(id: string): void {
        this.roster.remove(id);
        this.roster.rebuildTeam(this.team);
    }

    /**
     * Performs a place task (gathering items...): adds the reward to
     * the shared inventory when capacity allows, and reports the task
     * to missions so matching steps complete.
     */
    completeTask(task: { id?: string; itemId: string; quantity: number }): Result {
        if (!this.itemTable.has(task.itemId)) {
            return { ok: false, message: 'Unknown task reward.' };
        }
        const item = this.itemTable.createItem(task.itemId);
        if (!addItemCapped(this.team, item, task.quantity)) {
            return { ok: false, message: 'Inventory is full.' };
        }
        let missionMessage = '';
        if (task.id) {
            const justCompleted = this.missions.reportTask(task.id);
            if (justCompleted.length > 0) {
                for (const missionId of justCompleted) this.revertMissionMoves(missionId);
                this.applyMissionPayouts(justCompleted);
            }
            const titles = justCompleted
                .map((missionId) => this.missions.mission(missionId)?.title)
                .filter((title): title is string => Boolean(title));
            if (titles.length > 0) {
                missionMessage = ` Mission complete: ${titles.join(', ')}`;
            }
        }
        this.evaluateStory();
        return { ok: true, message: `You gathered ${task.quantity} ${item.name}.${missionMessage}` };
    }

    /**
     * Mission markers placed on a place ("mission here").
     */
    markersAt(placeId: string): { missionId: string; stepId: string }[] {
        return this.missions.markersAt(placeId);
    }

    /**
     * Active missions whose current step happens in the place.
     */
    activeMissionsAt(placeId: string): { missionId: string; title: string }[] {
        return this.missions.activeAt(placeId);
    }

    /**
     * The entries a shop still sells (empty = the shop is closed).
     */
    // ------------------------------------------------------------------
    // Transport missions (the first travel-mission slice).
    // ------------------------------------------------------------------

    /** Explicit entry at the current place: no day, no travel, no arrival. */
    enterTransportMissionHere(playerIds?: string[]) {
        if (this.activeTransportInstanceId) return this.activeTransportRun();
        const run = this.startTransportMissionAt(this.currentPlaceId, playerIds);
        if (run) this.activeTransportInstanceId = run.instanceId;
        return run;
    }

    pendingReprisal() {
        return this.pendingReprisalId ?
            this.reprisals.all().find((entry) => entry.reprisalId === this.pendingReprisalId && !entry.consumed) :
            undefined;
    }

    consumeReprisal() {
        if (!this.pendingReprisalId) return false;
        const consumed = this.reprisals.consume(this.pendingReprisalId);
        if (consumed) this.pendingReprisalId = null;
        return consumed;
    }

    transportMissionsList() {
        return this.transportMissions.missions();
    }

    availableTransportMissions(placeId: PlaceId) {
        return this.transportMissions.availableAt(placeId);
    }

    transportMissionInstance(missionId: string) {
        return this.transportMissions.instanceForMission(missionId);
    }

    acceptTransportMission(missionId: string) {
        return this.transportMissions.accept(missionId);
    }

    transportTriggerAt(placeId: string) {
        return this.transportMissions.headAt(placeId);
    }

    startTransportMissionAt(placeId: string, playerIds?: string[]) {
        const run = this.transportMissions.enterHeadAt(placeId);
        if (run) {
            this.activeTransportInstanceId = run.instanceId;
            const definition = this.transportMissions.mission(run.missionId);
            const ownedById = new Map<string, Character>();
            for (const character of this.team.getAll()) ownedById.set(character.id, character);
            for (const character of this.roster.all()) {
                if (!ownedById.has(character.id)) ownedById.set(character.id, character);
            }
            const playerMembers: MissionPartyMember[] = Array.from(ownedById.values())
                .filter((character) => !playerIds || playerIds.indexOf(character.id) !== -1)
                .map((character) => ({
                    character,
                    owner: 'player' as const,
                }));
            const crewMembers = definition ? buildTransportCrew(definition, run.instanceId) : [];
            this.activeTransportParty = new MissionParty([...playerMembers, ...crewMembers]);
            this.activeTransportParty.start();
            this.transportJourneyLog = [];
            this.transportEndSummaryRef = null;
            for (const member of this.activeTransportParty.all()) {
                if (member.owner === 'player') this.missionReserved.add(member.character.id);
            }
        }
        return run;
    }

    settleTransportBattle(
        outcome: 'won' | 'lost' | 'fled',
        kills: { enemyId: string; killerId: string }[] = [],
        affinityXp?: Readonly<Record<string, number>>,
    ) {
        const run = this.activeTransportRun();
        if (!run || !this.activeTransportParty) return undefined;
        const playerParticipants = this.activeTransportParty
            .all()
            .filter((member) => member.owner === 'player')
            .map((member) => member.character);
        // Settle affinity XP BEFORE settleMissionBattle revives downed players,
        // so only fighters who finished the battle alive receive it.
        const affinityXpRows = outcome === 'won' || outcome === 'fled' ?
            this.settleAffinityRewards(playerParticipants, affinityXp) :
            [];
        const result = settleMissionBattle(this.activeTransportParty, outcome);
        const xpRows: { name: string; gained: number; levels: number }[] = [];
        let leveled = false;
        if (outcome === 'won' && !result.wiped && !result.escortLost && kills.length > 0) {
            const alivePlayers = playerParticipants.filter((character) => character.stats.hp > 0);
            const creatureLevel = this.missionLevelOf(run.missionId) ?? 1;
            for (const kill of kills) {
                const killer = playerParticipants.find((character) => character.id === kill.killerId);
                if (!killer) continue;
                const grants = grantCombatXp({ killer, allies: alivePlayers, creatureLevel });
                for (const grant of grants) {
                    if (grant.levels > 0) leveled = true;
                    const existing = xpRows.find((row) => row.name === grant.character.name);
                    if (existing) {
                        existing.gained += grant.gained;
                        existing.levels += grant.levels;
                    } else {
                        xpRows.push({
                            name: grant.character.name,
                            gained: grant.gained,
                            levels: grant.levels,
                        });
                    }
                }
            }
        }
        if (result.escortLost) this.transportJourneyLog.push('An escort fell in battle — mission failed.');
        else if (result.wiped) this.transportJourneyLog.push('The caravan squad was defeated.');
        else if (result.fled) this.transportJourneyLog.push('Fled from the road ambush.');
        else this.transportJourneyLog.push('Road battle won — caravan presses on.');
        if (result.wiped || result.escortLost) this.cancelTransportMission(run.instanceId, 'failed');
        else if (result.fled) this.cancelTransportMission(run.instanceId, 'fled');
        else this.resolveTransportEvent(run.instanceId);
        return { ...result, xpRows, affinityXpRows, leveled };
    }

    requestMissionBattle(
        fightId: string,
        placeId: string,
        missionTransport = true,
        reprisalPlaceId?: string,
    ): void {
        this.missionBattleRequest = { fightId, placeId, missionTransport, reprisalPlaceId };
    }

    takeMissionBattleRequest(): {
        fightId: string;
        placeId: string;
        missionTransport: boolean;
        reprisalPlaceId?: string;
    } | null {
        const request = this.missionBattleRequest;
        this.missionBattleRequest = null;
        return request;
    }

    lastTravelEncounter(): TravelEncounterRarity {
        return this.travelEncounterRarity;
    }

    lastTravelEvent(): TravelEventDefinition | undefined {
        return this.lastTravelEventDefinition;
    }

    /** Live read-only snapshots of all four travel marble bags (optionally filtered by place). */
    marbleBagSnapshots(placeId?: string): MarbleBagTierSnapshot<TravelEventDefinition>[] {
        return this.travelEventPicker.snapshot(placeId, this.travelEncounterRatios);
    }

    /** Draws one event marble from a live tier bag (optionally scoped to a place). */
    drawFromMarbleBag(tier: TravelBagTier, placeId?: string): TravelEventDefinition | undefined {
        const entry = this.travelEventPicker.drawFromTier(tier, placeId);
        this.travelEncounterRarity = entry ? tier : 'none';
        this.lastTravelEventDefinition = entry;
        return entry;
    }

    /** Resets a single marble bag back to its full authored appearances. */
    resetMarbleBag(tier: TravelBagTier): void {
        this.travelEventPicker.resetBag(tier);
    }

    /** Registers a new event (global or place-scoped) into its tier's live marble bag. */
    registerTravelEvent(event: TravelEventDefinition): boolean {
        return this.travelEventPicker.addEvent(event.rarity, event);
    }

    isOnMission(characterId: string): boolean {
        return this.missionReserved.has(characterId);
    }

    applyReprisalLoss(placeId: string): void {
        this.team.gold = Math.max(0, this.team.gold - 200);
        this.currentPlaceId = placeId;
    }

    canSave(): boolean {
        return this.activeTransportInstanceId === null;
    }

    private releaseMissionPlayers(): void {
        this.missionReserved.clear();
    }

    private transportEventContext() {
        return {
            partySize: this.activeTransportPartyMembers().length,
            itemCount: (itemId: string) =>
                this.team.inventory.getItemSlotByItemId(itemId)?.totalQuantity ?? 0,
        };
    }

    activeTransportPartyMembers() {
        return this.activeTransportParty?.all() ?? [];
    }

    activeTransportRun() {
        return this.activeTransportInstanceId ?
            this.transportMissions.instance(this.activeTransportInstanceId) :
            undefined;
    }

    pendingTransportSummary(): TransportEndSummary | null {
        return this.transportEndSummaryRef;
    }

    clearTransportSummary(): void {
        this.transportEndSummaryRef = null;
    }

    private snapshotTransportCrew(): TransportEndCrewRow[] {
        return (this.activeTransportParty?.all() ?? []).map((member) => ({
            id: member.character.id,
            name: member.character.name,
            owner: member.owner,
            hp: Math.max(0, Math.round(member.character.stats.hp)),
            totalHp: Math.max(1, Math.round(member.character.stats.totalHp)),
            alive: member.character.stats.hp > 0,
        }));
    }

    advanceTransportMission(instanceId: string) {
        const result = this.transportMissions.advance(instanceId, this.transportEventContext());
        if (result.ok) {
            this.activeTransportParty?.recoverAtWaypoint();
            if (result.event?.kind === 'battle') {
                this.transportJourneyLog.push(result.message ?? `Ambush encountered (${result.event.id}).`);
            } else if (result.event?.kind === 'dialogue') {
                this.transportJourneyLog.push(result.message ?? 'Roadside encounter on the trail.');
            } else if (result.message) {
                this.transportJourneyLog.push(result.message);
            }
        }
        return result;
    }

    applyTransportDialogueEffects(instanceId: string, effects: Parameters<TransportMissionService['applyDialogueEffects']>[1]) {
        return this.transportMissions.applyDialogueEffects(instanceId, effects);
    }

    /** Discovery tier for a dialogue option (0 = unseen, 1 = hint, 2 = full breakdown). */
    choiceKnowledgeOf(choiceKey: string): ChoiceKnowledgeLevel {
        if (this.flags.has(choiceFlagKey(choiceKey, 2))) return 2;
        if (this.flags.has(choiceFlagKey(choiceKey, 1))) return 1;
        return 0;
    }

    /** Advances a dialogue option's discovery tier in session.flags (0 -> 1 -> 2). */
    recordChoiceUsed(choiceKey: string): ChoiceKnowledgeLevel {
        const current = this.choiceKnowledgeOf(choiceKey);
        if (current === 0) {
            this.flags.set(choiceFlagKey(choiceKey, 1));
            return 1;
        }
        if (current === 1) {
            this.flags.set(choiceFlagKey(choiceKey, 2));
            return 2;
        }
        return 2;
    }

    resolveTransportEvent(instanceId: string) {
        const result = this.transportMissions.resolvePending(instanceId, this.transportEventContext());
        if (result.ok) this.activeTransportParty?.recoverAtWaypoint();
        return result;
    }

    deliverTransportMission(instanceId: string) {
        const crewSnapshot = this.snapshotTransportCrew();
        const playerParticipants = (this.activeTransportParty?.all() ?? [])
            .filter((member) => member.owner === 'player')
            .map((member) => member.character);
        const result = this.transportMissions.deliver(instanceId);
        const loot: { name: string; quantity: number }[] = [];
        const skippedLoot: string[] = [];
        const xpRows: { name: string; gained: number; levels: number }[] = [];
        if (result.ok) {
            const definition = this.transportMissions.mission(result.instance.missionId);
            if (definition) this.currentPlaceId = definition.destinationPlaceId;
            if (result.delivery.rewardGold > 0) this.team.gold += result.delivery.rewardGold;
            if (result.delivery.completed) {
                const xpRecipients = playerParticipants.length > 0 ? playerParticipants : this.team.getAll();
                const missionLevel: Level = definition?.level ?? MIN_LEVEL;
                for (const grant of grantMissionXp(xpRecipients, missionLevel)) {
                    if (grant.gained > 0 || grant.levels > 0) {
                        xpRows.push({
                            name: grant.character.name,
                            gained: grant.gained,
                            levels: grant.levels,
                        });
                    }
                }
                if (xpRows.length > 0) result.delivery.xpRows = [...xpRows];
                this.syncKnownSkills();
                for (const entry of definition?.loot ?? []) {
                    const item = this.itemTable.createItem(entry.itemId);
                    if (!item) continue;
                    if (addItemCapped(this.team, item, entry.quantity)) {
                        loot.push({ name: item.name, quantity: entry.quantity });
                    } else {
                        skippedLoot.push(item.name);
                    }
                }
            }
            if (definition) {
                const originName = PLACES_BY_ID[definition.originPlaceId]?.name ?? definition.originPlaceId;
                const destinationName = PLACES_BY_ID[definition.destinationPlaceId]?.name ?? definition.destinationPlaceId;
                const message = result.delivery.completed ?
                    (skippedLoot.length > 0 ?
                        `Delivered to ${destinationName}. Inventory full: ${skippedLoot.join(', ')}.` :
                        `The cargo arrived at ${destinationName} safely.`) :
                    'The cargo was too damaged and was rejected.';
                this.transportEndSummaryRef = {
                    missionId: definition.id,
                    title: definition.title,
                    originPlaceId: definition.originPlaceId,
                    originName,
                    destinationPlaceId: definition.destinationPlaceId,
                    destinationName,
                    landedPlaceId: definition.destinationPlaceId,
                    outcome: 'delivered',
                    grade: result.delivery.grade,
                    win: result.delivery.completed,
                    message,
                    cargo: { ...result.instance.cargo },
                    goldGained: result.delivery.rewardGold,
                    loot: [...loot],
                    skippedLoot: [...skippedLoot],
                    xpRows: [...xpRows],
                    jobLevelUps: [...result.jobLevelUps],
                    crew: crewSnapshot,
                    journeyLog: [...this.transportJourneyLog],
                };
            }
            this.transportJourneyLog = [];
            this.releaseMissionPlayers();
            this.activeTransportParty?.restoreWorld();
            this.activeTransportParty = null;
            this.activeTransportInstanceId = null;
        }
        return { ...result, loot, skippedLoot, xpRows };
    }

    cancelTransportMission(instanceId: string, outcome: 'fled' | 'cancelled' | 'failed' = 'cancelled') {
        const instance = this.transportMissions.instance(instanceId);
        const definition = instance ? this.transportMissions.mission(instance.missionId) : undefined;
        const crewSnapshot = this.snapshotTransportCrew();
        const cargoSnapshot = instance ? { ...instance.cargo } : { quantity: 0, maxQuantity: 1, integrity: 0 };
        const cancelled = this.transportMissions.cancel(instanceId, outcome);
        if (cancelled && definition) this.currentPlaceId = definition.originPlaceId;
        if (cancelled) {
            if (definition && (outcome === 'fled' || outcome === 'failed')) {
                const originName = PLACES_BY_ID[definition.originPlaceId]?.name ?? definition.originPlaceId;
                const destinationName = PLACES_BY_ID[definition.destinationPlaceId]?.name ?? definition.destinationPlaceId;
                this.transportEndSummaryRef = {
                    missionId: definition.id,
                    title: definition.title,
                    originPlaceId: definition.originPlaceId,
                    originName,
                    destinationPlaceId: definition.destinationPlaceId,
                    destinationName,
                    landedPlaceId: definition.originPlaceId,
                    outcome,
                    grade: 'failed',
                    win: false,
                    message: outcome === 'fled' ?
                        `You abandoned the cargo and retreated to ${originName}.` :
                        `The caravan failed to reach ${destinationName} and returned to ${originName}.`,
                    cargo: cargoSnapshot,
                    goldGained: 0,
                    loot: [],
                    skippedLoot: [],
                    xpRows: [],
                    jobLevelUps: [],
                    crew: crewSnapshot,
                    journeyLog: [...this.transportJourneyLog],
                };
            }
            this.transportJourneyLog = [];
            this.releaseMissionPlayers();
            this.activeTransportParty?.restoreWorld();
            this.activeTransportParty = null;
            this.activeTransportInstanceId = null;
        }
        return cancelled;
    }

    shopEntries(shopId: string): ShopEntry[] {
        return this.shops.entries(shopId);
    }

    /** True when the shop has nothing left to sell. */
    shopClosed(shopId: string): boolean {
        return this.shops.closed(shopId);
    }

    buy(shopId: string, entry: ShopEntry): Result<'ok' | 'no_gold' | 'inventory_full' | 'sold_out'> {
        return this.shops.buy(shopId, entry);
    }

    sell(itemId: string): Result {
        return this.shops.sell(itemId);
    }

    equipBySlot(
        characterId: string,
        itemId: string,
        slot: EquipmentSlot,
        replaceIndex?: number,
    ): EquipResult {
        if (this.isOnMission(characterId)) {
            return {
                ok: false,
                code: 'not-equippable',
                message: 'That character is on a mission.',
                replaced: [],
            };
        }
        const character = this.characterOrRoster(characterId);
        if (!character) {
            return { ok: false, code: 'no-copies', message: 'That character is not in the party.', replaced: [] };
        }
        return equipFromInventory(this.team, character, itemId, slot, replaceIndex);
    }

    unequipSlot(characterId: string, slot: EquipmentSlot, index = 0): UnequipResult {
        if (this.isOnMission(characterId)) {
            return {
                ok: false,
                code: 'not-equippable',
                message: 'That character is on a mission.',
                removed: [],
            };
        }
        const character = this.characterOrRoster(characterId);
        if (!character) {
            return { ok: false, code: 'empty-slot', message: 'That character is not in the party.', removed: [] };
        }
        return unequipToInventory(this.team, character, slot, index);
    }

    /**
     * Swaps the character's job: the old job's stat bonuses are removed,
     * the new job's are applied straight to the stats, and every item
     * the new job cannot wield is unequipped back into the inventory.
     * SKILL_SPECS follow the job automatically (they derive from jobOf).
     */
    assignJob(characterId: string, jobId: JobsId): Result {
        return this.jobs.assign(characterId, jobId);
    }

    changeJob(characterId: string, jobId: JobsId): Result {
        if (this.isOnMission(characterId)) {
            return { ok: false, message: 'That character is on a mission.' };
        }
        return this.jobs.change(characterId, jobId);
    }

    setSecondaryJob(characterId: string, jobId: JobsId | null): Result {
        if (this.isOnMission(characterId)) {
            return { ok: false, message: 'That character is on a mission.' };
        }
        return this.jobs.setSecondaryJob(characterId, jobId);
    }

    setPassiveSlot(characterId: string, slotIndex: number, skillId: string | null): Result {
        return this.jobs.setPassiveSlot(characterId, slotIndex, skillId);
    }

    /** Story-driven Affinity XP grant (not tied to mission payouts). */
    grantAffinityXp(
        characterId: string,
        amount: number,
    ): { levelsGained: number; pendingPicks: number } {
        const character = this.characterOrRoster(characterId);
        if (!character) return { levelsGained: 0, pendingPicks: 0 };
        const result = applyAffinityXp(character, amount);
        this.syncKnownSkills();
        return result;
    }

    private grantWeapon(characterId: string, itemId: string): void {
        this.jobs.grantWeapon(characterId, itemId);
    }

    useItemOn(itemId: string, characterId: string): boolean {
        const character = this.characterOrRoster(characterId);
        if (!character) return false;
        return applyItemOnCharacter(this.team, character, itemId);
    }

    skillTreeOf(characterId: string): SkillTree | undefined {
        const existing = this.skillTrees.get(characterId);
        if (existing) return existing;
        const character = this.characterOrRoster(characterId);
        if (!character) return undefined;
        const tree = characterId === 'hero' || character.id === 'player' ?
            createHeroTree() :
            createCompanionTree();
        this.skillTrees.set(characterId, tree);
        return tree;
    }

    // Default skills plus the base ones of the character plus the skills
    // granted by learned tree nodes, plus the job's owned skills (the
    // level-3 and level-5 unlocks of its progression ladder).
    availableSkillIds(character: Character): string[] {
        const base = skillIdsOf(character);
        const tree = this.skillTreeOf(character.id);
        const learned = tree ? tree.learnedSkillIds() : [];
        const activationSkill = affinityActivationSkillId(character);
        const ids: string[] = [];
        for (const id of [
            ...defaultSkillIds(),
            ...base,
            ...ownedJobSkills(character),
            ...secondaryJobSkillsOf(character),
            ...(activationSkill ? [activationSkill] : []),
            ...(character.passiveSlots ?? []).filter((id): id is string => Boolean(id)),
            ...learned,
        ]) {
            if (ids.indexOf(id) === -1) ids.push(id);
        }
        return ids;
    }

    /** Whether the player has seen this skill learned by the party. */
    knowsSkill(skillId: string): boolean {
        return this.knownSkillIds.has(skillId);
    }

    /**
     * Recomputes the player's known-skill memory: every skill the held job
     * of a character in the team or the roster has taught so far becomes
     * known. Idempotent, so it can backfill recruits that arrived already
     * trained and old saves. The job pages read it; combat ignores it.
     */
    syncKnownSkills(): void {
        for (const character of [...this.team.getAll(), ...this.roster.all()]) {
            const heldSkills = heldJobsOf(character).flatMap((jobId) =>
                ownedJobSkills(character, jobId as JobsId),
            );
            const activationSkill = affinityActivationSkillId(character);
            for (const skillId of [
                ...heldSkills,
                ...ownedJobSkills(character),
                ...secondaryJobSkillsOf(character),
                ...(activationSkill ? [activationSkill] : []),
                ...ownedAffinitySkills(character),
                ...(character.passiveSlots ?? []).filter((id): id is string => Boolean(id)),
            ]) {
                this.knownSkillIds.add(skillId);
            }
        }
    }

    unlockNode(characterId: string, nodeId: string): Result {
        const character = this.characterOrRoster(characterId);
        const tree = this.skillTreeOf(characterId);
        if (!character || !tree) {
            return { ok: false, message: 'No skill tree for this character.' };
        }

        const node = tree.node(nodeId);
        if (!node) {
            return { ok: false, message: 'Unknown skill node.' };
        }
        if (tree.isLearned(nodeId)) {
            return { ok: false, message: 'Already learned.' };
        }

        const context = { character, session: this, tree };
        if (!tree.unlock(node, context)) {
            const unmet = node.conditions
                .filter((condition) => !condition.isMet(context))
                .map((condition) => condition.describe());
            return { ok: false, message: `Requirements not met: ${unmet.join('; ')}` };
        }

        return { ok: true, message: `Learned ${node.name}!` };
    }

    private rollLoot(table?: DropTable): LootDrop[] {
        if (!table) return [];
        return this.lootRoller.roll(table);
    }

    private grantLoot(drops: LootDrop[]): void {
        for (const drop of drops) {
            // Drops referencing items outside the catalog are skipped,
            // and so are drops that would overflow the inventory
            // capacity: loot tables may outlive the item catalog during
            // rebuilds.
            if (!this.itemTable.has(drop.itemId)) continue;
            const item = this.itemTable.createItem(drop.itemId);
            if (!canAddItem(this.team, item)) continue;
            this.team.inventory.addItem(item, drop.quantity);
        }
    }

    private removeNpcFromPlace(placeId: string, npcId: string): void {
        const list = this.npcs.get(placeId) ?? [];
        this.npcs.set(placeId, list.filter((npc) => npc.id !== npcId));
    }

    private checkSpecialEncounters(placeId: string): { id: string; name: string } | null {
        const count = this.encounterTracker.victoriesAt(placeId);

        for (const special of this.specials) {
            if (special.placeId !== placeId) continue;
            if (special.repeat === 'once' && this.spawnedSpecials.has(special.id)) continue;

            const triggered = special.repeat === 'once' ?
                count === special.triggerAfter :
                count % special.triggerAfter === 0;

            if (!triggered) continue;
            if (this.findNpc(special.id)) continue; // still there (undefeated)

            const npc = buildSpecialNpc(special);
            const list = this.npcs.get(placeId) ?? [];
            list.push(npc);
            this.npcs.set(placeId, list);
            this.spawnedSpecials.add(special.id);
            return { id: npc.id, name: npc.character.name };
        }

        return null;
    }

    finishCombat(result: 'won' | 'lost' | 'fled', context: CombatEndContext): CombatEndResult {
        const { fightMission, failedMissionTitles, report } = this.prepareCombatEnd(context, result);

        if (result === 'fled') {
            return this.fledCombatResult(context, fightMission, failedMissionTitles, report);
        }

        if (result === 'lost') {
            return this.lostCombatResult(context, fightMission, failedMissionTitles, report);
        }

        const completedMissions = this.missions.reportBattle('won');

        // MISSIONS finished by the victory: the people that travelled
        // with them go back home.
        for (const missionId of completedMissions) {
            this.revertMissionMoves(missionId);
        }

        const payouts = this.applyMissionPayouts(completedMissions, {
            participants: context.participants,
        });
        const levelUpNames = payouts.levelUpNames;
        const itemsGained = payouts.itemsGained;
        let goldGained = payouts.goldGained;

        // A won battle can open the mission's next beat (dialogue
        // and/or its battle). Handled by the shared beat queue.
        this.queueNextBeat(fightMission);

        const { npc, placeId } = context;
        this.encounterTracker.recordVictory(placeId);

        // The allies that actually fought earn the XP and assists. A
        // hybrid battle passes its participants explicitly (a manualId
        // boss fight leaves the player's party out, so it earns nothing
        // there); everything else defaults to the active party.
        const fighters = context.fighters ?? [];
        const participants = context.participants ?? this.team.getAll();
        const battleAllies = participants.filter(
            (character, index, list) =>
                character.stats.hp > 0 &&
                list.findIndex((entry) => entry.id === character.id) === index,
        );
        const killerOf = (killerId: string): Character | undefined =>
            this.team.getCharacter(killerId) ??
            participants.find((character) => character.id === killerId) ??
            fighters.find((fighter) => fighter.id === killerId);

        let leveled: boolean;
        let message: string;
        let unlockedEast = false;
        const xpRows: { name: string; gained: number; levels: number }[] = [];
        const addXpRow = (grant: { character: Character; gained: number; levels: number }) => {
            const existing = xpRows.find((row) => row.name === grant.character.name);
            if (existing) {
                existing.gained += grant.gained;
                existing.levels += grant.levels;
            } else {
                xpRows.push({ name: grant.character.name, gained: grant.gained, levels: grant.levels });
            }
        };

        if (npc) {
            const killerId = context.kills?.[0]?.killerId;
            const killer = (killerId ? this.team.getCharacter(killerId) : undefined) ?? this.team.getAlive()[0];
            const xpGrants = grantCombatXp({
                killer,
                allies: this.team.getAlive(),
                creatureLevel: npc.level ?? 1,
                customXp: npc.customXp,
            });
            leveled = xpGrants.some((grant) => grant.levels > 0);
            for (const grant of xpGrants) addXpRow(grant);
            this.team.gold += npc.goldReward;
            goldGained += npc.goldReward;

            if (npc.recruitOnDefeat) {
                npc.character.stats.hp = 1;
                npc.character.stats.isAlive = 1;
                this.team.addCharacter(npc.character);
                syncCharacterPosition(npc.character);
                this.removeNpcFromPlace(placeId, npc.id);
            } else if (npc.respawns) {
                npc.character.stats.hp = npc.character.stats.totalHp;
                npc.character.stats.isAlive = 1;
            } else {
                this.removeNpcFromPlace(placeId, npc.id);
            }

            const xpSummary = xpGrants.map((grant) => `${grant.character.name} +${grant.gained} XP`).join(' · ');
            message = npc.recruitOnDefeat ?
                `${npc.character.name} joined your party!` :
                leveled ?
                    `Victory! +${npc.goldReward}g · ${xpSummary} · leveled up!` :
                    `Victory! +${npc.goldReward}g · ${xpSummary}.`;
        } else {
            const kills = context.kills ?? [];
            let anyLeveled = false;
            let totalXp = 0;
            const creatureLevel = this.missionLevelOf(context.missionId) ?? context.fight?.level ?? 1;
            const grantForKiller = (killer: Character) => {
                const grants = grantCombatXp({ killer, allies: battleAllies, creatureLevel });
                totalXp += grants.reduce((sum, grant) => sum + grant.gained, 0);
                for (const grant of grants) addXpRow(grant);
                if (grants.some((grant) => grant.levels > 0)) anyLeveled = true;
            };

            if (kills.length > 0) {
                for (const kill of kills) {
                    const killer = killerOf(kill.killerId);
                    if (killer) grantForKiller(killer);
                }
            } else {
                const fallback = this.team.getAlive()[0] ?? fighters.find((fighter) => fighter.stats.hp > 0);
                if (fallback) grantForKiller(fallback);
            }

            leveled = anyLeveled;
            this.team.gold += 15;
            goldGained += 15;
            message = leveled ? `Victory! ${totalXp} XP total — someone leveled up!` : `Victory! ${totalXp} XP total.`;
        }

        for (const row of payouts.xpRows) {
            const existing = xpRows.find((entry) => entry.name === row.name);
            if (existing) {
                existing.gained += row.gained;
                existing.levels += row.levels;
            } else {
                xpRows.push({ ...row });
            }
        }
        if (payouts.leveled) leveled = true;

        const drops = this.rollLoot(npc ? npc.dropTable : undefined);
        this.grantLoot(drops);
        for (const drop of drops) {
            if (!this.itemTable.has(drop.itemId)) continue;
            const name = this.itemTable.createItem(drop.itemId).name;
            const existing = itemsGained.find((entry) => entry.name === name);
            if (existing) {
                existing.quantity += drop.quantity;
            } else {
                itemsGained.push({ name, quantity: drop.quantity });
            }
        }

        const specialSpawn = this.checkSpecialEncounters(placeId);
        if (specialSpawn) {
            message = `A special encounter appeared: ${specialSpawn.name}!`;
        }

        const united = ['north_resident', 'south_resident'].every((id) =>
            this.team.getAll().some((c) => c.id === id),
        );
        if (united && !this.unlocked.has(FLAGS.EAST_FIELD_UNLOCKED)) {
            this.unlocked.add(FLAGS.EAST_FIELD_UNLOCKED);
            this.unlocked.add(FLAGS.FARO_UNLOCKED);
            unlockedEast = true;
            if (!specialSpawn) {
                message = 'You united the villages! The east road is now open.';
            }
        }

        if (completedMissions.length > 0 && !specialSpawn) {
            const titles = completedMissions
                .map((missionId) => this.missions.mission(missionId)?.title)
                .filter((title): title is string => Boolean(title));
            if (titles.length > 0) {
                message = `${message} Mission complete: ${titles.join(', ')}`;
            }
        }

        if (levelUpNames.length > 0) {
            const names = levelUpNames.join(', ');
            message = `${message} ${names} ${levelUpNames.length === 1 ? 'has' : 'have'} a level up available!`;
        }

        const affinityXpRows = this.settleAffinityRewards(participants, context.affinityXp);

        this.evaluateStory();
        this.restAfterBattle();

        return {
            message,
            leveled,
            unlockedEast,
            drops,
            specialSpawn,
            report,
            xpRows,
            affinityXpRows: affinityXpRows.length > 0 ? affinityXpRows : undefined,
            jobLevelUps: levelUpNames.length > 0 ? levelUpNames : undefined,
            itemsGained: itemsGained.length > 0 ? itemsGained : undefined,
            goldGained,
        };
    }

    /**
     * Transfers battle-accumulated Affinity XP to participating characters
     * who finished the battle alive (must run BEFORE post-battle heals/revives).
     */
    private settleAffinityRewards(
        participants: Iterable<Character>,
        affinityXp?: Readonly<Record<string, number>>,
    ): { name: string; gained: number; levels: number }[] {
        if (!affinityXp) return [];
        const grants = settleBattleAffinityXp(participants, affinityXp);
        if (grants.length > 0) this.syncKnownSkills();
        return grants.map((grant) => ({
            name: grant.character.name,
            gained: grant.gained,
            levels: grant.levels,
        }));
    }

    /**
     * Battle-end safety net and outcome hooks. Also recovers the camp
     * fighters of a sparring match, whatever its outcome.
     */
    private prepareCombatEnd(
        context: CombatEndContext,
        result: 'won' | 'lost' | 'fled',
    ): { fightMission?: MissionRunner; failedMissionTitles: string[]; report?: BattleReport } {
        const fight = context.fight ?? (context.fightId ? getFight(context.fightId) : undefined);
        const cleanupTargets = [
            ...(context.participants ?? this.team.getAll()),
            ...(context.fighters ?? []),
            ...this.team.getAll(),
            ...(fight?.enemyIds ?? []).map((id) => this.findNpc(id)?.character),
        ].filter((character): character is NonNullable<typeof character> => Boolean(character));
        for (const character of cleanupTargets) {
            clearStatuses(character, { keepPersistent: true });
        }

        const fightMission = context.missionId ? this.missions.runner(context.missionId) : undefined;
        if (fight && fightMission) {
            if (result === 'won') fight.onWin?.(fightMission);
            else if (result === 'fled') fight.onFlee?.(fightMission);
            else if (result === 'lost') fight.onLose?.(fightMission);
            if (fightMission.isFailed()) {
                this.revertMissionMoves(fightMission.missionId());
                this.missions.forgetFailure(fightMission.missionId());
            }
        }

        if (fight?.enemyIds) {
            for (const id of fight.enemyIds) {
                const enemy = this.findNpc(id);
                if (enemy) {
                    enemy.character.stats.hp = enemy.character.stats.totalHp;
                    enemy.character.stats.isAlive = 1;
                }
            }
        }

        const failedMissionTitles = fightMission?.isFailed() ? [fightMission.title()] : [];
        return { fightMission, failedMissionTitles, report: context.tracker?.report() };
    }

    /** Running away: no rewards, no punishment; the fought npc recovers. */
    private fledCombatResult(
        context: CombatEndContext,
        fightMission: MissionRunner | undefined,
        failedMissionTitles: string[],
        report?: BattleReport,
    ): CombatEndResult {
        if (context.npc) {
            context.npc.character.stats.hp = context.npc.character.stats.totalHp;
            context.npc.character.stats.isAlive = 1;
        }
        const affinityXpRows = this.settleAffinityRewards(
            context.participants ?? this.team.getAll(),
            context.affinityXp,
        );
        this.missions.reportBattle('fled');
        this.queueNextBeat(fightMission);
        this.evaluateStory();
        this.restAfterBattle();
        return {
            message: failedMissionTitles.length > 0 ?
                `You fled the battle. Mission failed: ${failedMissionTitles.join(', ')}` :
                'You fled the battle.',
            leveled: false,
            unlockedEast: false,
            drops: [],
            specialSpawn: null,
            report,
            affinityXpRows: affinityXpRows.length > 0 ? affinityXpRows : undefined,
        };
    }

    /** A defeat wakes the party at the start place and resets the world. */
    private lostCombatResult(
        context: CombatEndContext,
        fightMission: MissionRunner | undefined,
        failedMissionTitles: string[],
        report?: BattleReport,
    ): CombatEndResult {
        this.currentPlaceId = context.returnPlaceId ?? START_CONFIG.startPlaceId;
        for (const member of this.team.getAll()) {
            member.stats.hp = 1;
            member.stats.isAlive = 1;
        }
        for (const fighter of context.fighters ?? []) {
            fighter.stats.hp = 1;
            fighter.stats.isAlive = 1;
        }
        if (context.npc) {
            context.npc.character.stats.hp = context.npc.character.stats.totalHp;
            context.npc.character.stats.isAlive = 1;
        }
        this.missions.reportBattle('lost');
        this.queueNextBeat(fightMission);
        this.evaluateStory();
        this.restAfterBattle();
        return {
            message: failedMissionTitles.length > 0 ?
                `Your party was defeated. You wake up in Central Town. Mission failed: ${failedMissionTitles.join(', ')}` :
                'Your party was defeated. You wake up in Central Town.',
            leveled: false,
            unlockedEast: false,
            drops: [],
            specialSpawn: null,
            report,
        };
    }

    /**
     * Mission rewards: gold, items, dynamic mission XP (scaled by conceptual
     * mission level), and global crew Job XP (60 standard / 50 transport /
     * 30 per character sent on dispatch missions).
     */
    private applyMissionPayouts(
        completedMissions: string[],
        options: { participants?: Character[]; sentCount?: number } = {},
    ): {
        levelUpNames: string[];
        itemsGained: { name: string; quantity: number }[];
        goldGained: number;
        xpRows: { name: string; gained: number; levels: number }[];
        leveled: boolean;
    } {
        const levelUpNames: string[] = [];
        const itemsGained: { name: string; quantity: number }[] = [];
        const xpRows: { name: string; gained: number; levels: number }[] = [];
        let goldGained = 0;
        let leveled = false;
        const crew = this.guildCharacters();
        const xpRecipients = options.participants && options.participants.length > 0 ?
            options.participants :
            this.team.getAll();

        for (const missionId of completedMissions) {
            const mission = this.missions.mission(missionId);
            const details = mission?.details;
            const rewardGold = details?.rewardGold ?? 0;
            if (rewardGold > 0) {
                this.team.gold += rewardGold;
                goldGained += rewardGold;
            }
            for (const reward of details?.rewards ?? []) {
                if (!this.itemTable.has(reward.itemId)) continue;
                const item = this.itemTable.createItem(reward.itemId);
                if (!canAddItem(this.team, item)) continue;
                this.team.inventory.addItem(item, reward.quantity);
                const existing = itemsGained.find((entry) => entry.name === item.name);
                if (existing) {
                    existing.quantity += reward.quantity;
                } else {
                    itemsGained.push({ name: item.name, quantity: reward.quantity });
                }
            }

            if (mission) {
                const missionLevel: Level = mission.level ?? MIN_LEVEL;
                for (const grant of grantMissionXp(xpRecipients, missionLevel)) {
                    if (grant.levels > 0) leveled = true;
                    if (grant.gained <= 0 && grant.levels <= 0) continue;
                    const existing = xpRows.find((row) => row.name === grant.character.name);
                    if (existing) {
                        existing.gained += grant.gained;
                        existing.levels += grant.levels;
                    } else {
                        xpRows.push({
                            name: grant.character.name,
                            gained: grant.gained,
                            levels: grant.levels,
                        });
                    }
                }
            }

            const missionType = mission?.type ?? MISSION_TYPE.STANDARD;
            const sentCount = options.sentCount ?? details?.expedition?.members ?? 1;
            for (const name of grantCrewJobXp(crew, missionType, sentCount)) {
                if (levelUpNames.indexOf(name) === -1) levelUpNames.push(name);
            }
        }
        this.syncKnownSkills();
        return { levelUpNames, itemsGained, goldGained, xpRows, leveled };
    }

    exportSave(): SaveData {
        return exportSessionSave(this.savePeer());
    }

    static fromSave(raw: unknown): WorldSession {
        const session = new WorldSession();
        restoreSessionSave(session.savePeer(), raw);
        return session;
    }

    /** The narrow surface the save format reads and restores. */
    private savePeer(): SessionSavePeer {
        const session = this;
        return {
            itemTable: this.itemTable,
            specials: this.specials,
            get team() {
                return session.team;
            },
            get roster() {
                return session.roster;
            },
            get missions() {
                return session.missions;
            },
            get calendar() {
                return session.calendar;
            },
            get flags() {
                return session.flags;
            },
            get story() {
                return session.story;
            },
            get shops() {
                return session.shops;
            },
            get currentPlaceId() {
                return session.currentPlaceId;
            },
            get unlocked() {
                return session.unlocked;
            },
            get npcs() {
                return session.npcs;
            },
            get storyHidden() {
                return session.storyHidden;
            },
            get spawnedSpecials() {
                return session.spawnedSpecials;
            },
            findNpc: (npcId) => this.findNpc(npcId),
            allNpcs: () => this.allNpcs(),
            npcsAt: (placeId) => this.npcsAt(placeId),
            moveNpc: (npcId, toPlaceId) => this.moveNpc(npcId, toPlaceId),
            skillTreeOf: (characterId) => this.skillTreeOf(characterId),
            syncKnownSkills: () => this.syncKnownSkills(),
            ensureMissionUnits: () => this.ensureMissionUnits(),
            queueDialogueBeat: (runner, beat, pushLines) => this.queueDialogueBeat(runner, beat, pushLines),
            encounters: () => this.encounterTracker.snapshot(),
            knownSkills: () => Array.from(this.knownSkillIds),
            spawnedSpecialIds: () => Array.from(this.spawnedSpecials),
            skillTreeSnapshot: () => Array.from(this.skillTrees).map(([characterId, tree]) => ({
                characterId,
                learned: Array.from(tree.learned),
            })),
            setTeam: (team) => {
                this.team = team;
            },
            setCurrentPlaceId: (placeId) => {
                this.currentPlaceId = placeId;
            },
            setUnlocked: (unlocked) => {
                this.unlocked = new Set(unlocked);
            },
            setNpcs: (npcs) => {
                this.npcs = npcs;
            },
            setStoryHidden: (hidden) => {
                this.storyHidden = new Set(hidden);
            },
            setSpawnedSpecials: (ids) => {
                this.spawnedSpecials = new Set(ids);
            },
            setKnownSkills: (ids) => {
                this.knownSkillIds = new Set(ids);
            },
            setEncounterVictories: (placeId, victories) => {
                this.encounterTracker.setVictories(placeId, victories);
            },
            transportSnapshot: () => this.transportMissions.snapshot(),
            restoreTransportMissions: (saved) => {
                this.transportMissions.restore(saved);
            },
            completedTransportSnapshot: () => this.transportMissions.snapshotCompleted(),
            restoreCompletedTransportMissions: (saved) => {
                this.transportMissions.restoreCompleted(saved);
            },
            reprisalsSnapshot: () => this.reprisals.snapshot(),
            restoreReprisals: (saved) => {
                this.reprisals.restore(saved);
            },
            pushMessages: (lines) => this.pushStoryLines(lines),
        };
    }
}
