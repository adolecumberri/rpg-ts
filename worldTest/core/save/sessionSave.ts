import { Character, Team } from '../../../src';
import type { ItemTable } from '../loot/itemTable';
import type { NPC } from '../types';
import type { Roster } from '../roster';
import type { MissionManager, MissionRunner, MissionStep } from '../missions';
import type { GameCalendar } from '../calendar';
import type { FlagRegistry } from '../flagRegistry';
import type { FaintRegistry } from '../fainting';
import type { StoryEngine } from '../story';
import type { ShopService } from '../shopService';
import type { SpecialEncounter } from '../encounters/specialEncounter';
import type { SkillTree } from '../skillTree/skillTree';
import type { DialogueLine } from '../dialogue';
import { PLACES, PLACE_NPC_IDS, buildNpcsFromPlaces, createInitialWorld } from '../world';
import { ACT1 } from '../config/act1';
import { SAVE_VERSION } from './saveData';
import type { SaveData, SavedCharacter, SavedNpc } from './saveData';
import type { SavedTransportInstance } from '../missions/transport/types';
import type { Reprisal } from '../missions/transport/reprisal';
import { isSaveData } from './saveData';
import { serializeCharacter } from './characterSave';
import { buildCharacterFromSave } from './saveSystem';
import {
    applyJobBonuses,
    heldJobOf,
    jobById,
    jobOfCharacter,
    wireCharacterGrowth,
} from '../jobs';
import {
    equipInto,
    equippedItemsOf,
    firstFreeHole,
    migrateLegacyEquipment,
} from '../equipment/loadout';
import { applyCarryStatus } from '../fainting';
import { buildSpecialNpc } from '../encounters/specialEncounter';

// ---------------------------------------------------------------------------
// Session persistence. WorldSession owns the live world; this module owns
// the conversion between that world and SaveData (including all legacy
// save migrations). The session supplies a peer object with the small
// surface the save format needs instead of the module reaching into the
// session's fields.
// ---------------------------------------------------------------------------

export type SessionSavePeer = {
    readonly itemTable: ItemTable;
    readonly specials: readonly SpecialEncounter[];
    readonly team: Team;
    readonly roster: Roster;
    readonly missions: MissionManager;
    readonly calendar: GameCalendar;
    readonly flags: FlagRegistry;
    readonly faints: FaintRegistry;
    readonly story: StoryEngine;
    readonly shops: ShopService;
    readonly currentPlaceId: string;
    readonly unlocked: ReadonlySet<string>;
    readonly npcs: Map<string, NPC[]>;
    readonly storyHidden: ReadonlySet<string>;
    readonly spawnedSpecials: ReadonlySet<string>;

    findNpc(npcId: string): NPC | undefined;
    allNpcs(): NPC[];
    npcsAt(placeId: string): NPC[];
    moveNpc(npcId: string, toPlaceId: string): void;
    skillTreeOf(characterId: string): SkillTree | undefined;
    syncKnownSkills(): void;
    ensureMissionUnits(): void;
    expireCorpses(): string[];
    queueDialogueBeat(
        runner: MissionRunner,
        beat: Extract<MissionStep, { kind: 'dialogue' }>,
        pushLines: (lines: DialogueLine[]) => void,
    ): void;
    pushMessages(lines: DialogueLine[]): void;
    encounters(): { placeId: string; victories: number }[];
    knownSkills(): string[];
    spawnedSpecialIds(): string[];
    skillTreeSnapshot(): { characterId: string; learned: string[] }[];

    setTeam(team: Team): void;
    setCurrentPlaceId(placeId: string): void;
    setUnlocked(unlocked: Set<string>): void;
    setNpcs(npcs: Map<string, NPC[]>): void;
    setStoryHidden(hidden: Set<string>): void;
    setSpawnedSpecials(ids: Set<string>): void;
    setKnownSkills(ids: Set<string>): void;
    setEncounterVictories(placeId: string, victories: number): void;
    transportSnapshot(): SavedTransportInstance[];
    restoreTransportMissions(saved: SavedTransportInstance[]): void;
    reprisalsSnapshot(): Reprisal[];
    restoreReprisals(saved: Reprisal[]): void;
};

export function exportSessionSave(peer: SessionSavePeer): SaveData {
    const npcs: SavedNpc[] = [];
    for (const [placeId, list] of peer.npcs) {
        for (const npc of list) {
            npcs.push({
                id: npc.id,
                placeId,
                hp: npc.character.stats.hp,
                isAlive: npc.character.stats.isAlive,
                // What the npc became between fights: level, xp and its
                // evolved stats, so a rematch faces the same opponent
                // instead of a content-fresh copy.
                level: npc.character.experience.level,
                currentXp: npc.character.experience.currentXp,
                stats: {
                    attack: npc.character.stats.attack,
                    defence: npc.character.stats.defence,
                    magicDefence: npc.character.stats.magicDefence,
                    speed: npc.character.stats.speed,
                    magic: npc.character.stats.magic,
                    critChance: npc.character.stats.critChance,
                    critMultiplier: npc.character.stats.critMultiplier,
                },
            });
        }
    }

    // World npcs that are no longer around (recruited/defeated).
    const removedNpcs: string[] = [];
    for (const npcId of PLACE_NPC_IDS) {
        if (!peer.findNpc(npcId)) removedNpcs.push(npcId);
    }

    const teamIds = new Set(peer.team.getAll().map((character) => character.id));

    // The roster covers everyone: pooled characters plus any team member
    // added outside the roster (legacy flows).
    const rosterPool = [...peer.roster.all()];
    for (const character of peer.team.getAll()) {
        if (!peer.roster.has(character.id)) rosterPool.push(character);
    }

    return {
        version: SAVE_VERSION,
        currentPlaceId: peer.currentPlaceId,
        gold: peer.team.gold,
        unlocked: Array.from(peer.unlocked),
        team: peer.team.getAll().map((character) => serializeCharacter(character)),
        roster: rosterPool.map((character) => ({
            ...serializeCharacter(character),
            active: teamIds.has(character.id),
        })),
        inventory: peer.team.inventory.getAllItems().map((slot) => ({
            itemId: slot.item.id,
            quantity: slot.quantity,
            totalQuantity: slot.totalQuantity,
        })),
        npcs,
        removedNpcs,
        encounters: peer.encounters(),
        spawnedSpecials: peer.spawnedSpecialIds(),
        skillTrees: peer.skillTreeSnapshot(),
        knownSkills: peer.knownSkills(),
        missions: peer.missions.serialize(),
        missionBoard: peer.missions.serializeBoard(),
        calendarDay: peer.calendar.totalDays(),
        flags: peer.flags.all(),
        storyHiddenPlaces: Array.from(peer.storyHidden),
        story: peer.story.snapshot(),
        shops: peer.shops.snapshot(),
        transportMissions: peer.transportSnapshot(),
        reprisals: peer.reprisalsSnapshot(),
        fainted: peer.faints.snapshot(),
        deceased: peer.faints.deceasedIds(),
    };
}

export function restoreSessionSave(peer: SessionSavePeer, raw: unknown): void {
    if (!isSaveData(raw)) {
        throw new Error('Invalid save data: missing version, place, team, inventory or npcs.');
    }
    const data = raw;
    if (data.version !== SAVE_VERSION) {
        throw new Error(`Unsupported save version: ${data.version}.`);
    }

    const team = new Team();
    const restored: Character[] = [];
    const activeIds: string[] = [];
    const teamIds = data.team.map((saved) => saved.id);

    const restoreCharacter = (saved: SavedCharacter): Character => {
        const character = buildCharacterFromSave(saved);
        // The held job: new saves carry it and the saved stats already
        // include its bonuses. Old saves self-heal by adopting the
        // default job and applying its bonuses once.
        const savedJob = saved.jobId ? jobById(saved.jobId) : undefined;
        const defaultJob = jobOfCharacter(character.id);
        if (savedJob) {
            character.jobId = savedJob.id;
        } else if (defaultJob) {
            character.jobId = defaultJob.id;
            applyJobBonuses(character, defaultJob);
        }
        // The visual battle row belongs to the held job now (the old
        // manual formation is gone), so the save's row is ignored.
        const restoredJob = savedJob ?? defaultJob;
        if (restoredJob) character.position = restoredJob.position;
        // The saved stats are authoritative (content-defined characters
        // keep their numbers): only the growth is reattached for future
        // level-ups — the live handler adds the CURRENT job's gains.
        wireCharacterGrowth(character);
        for (const equipment of saved.equipment) {
            if (!peer.itemTable.has(equipment.itemId)) continue;
            const item = peer.itemTable.createItem(equipment.itemId);
            character.equipment.equipOrReplace(item, character);
        }
        // The five-hole loadout (optional: saves made before it existed
        // keep their legacy equipment only; entries without a hole fill
        // the first free one).
        for (const entry of saved.loadout ?? []) {
            if (!peer.itemTable.has(entry.itemId)) continue;
            const hole = typeof entry.hole === 'number' ? entry.hole : firstFreeHole(character);
            equipInto(character, hole, peer.itemTable.createItem(entry.itemId));
        }
        // Saves made before the five-hole loadout carry their gear only
        // in the legacy manager; migrate it so the new UI shows it.
        if (!saved.loadout || saved.loadout.length === 0) {
            migrateLegacyEquipment(character);
        }
        return character;
    };

    if (data.roster) {
        for (const saved of data.roster) {
            const character = restoreCharacter(saved);
            restored.push(character);
            if (saved.active && teamIds.indexOf(character.id) === -1) {
                activeIds.push(character.id);
            }
        }
        // The team field carries the active party order: it wins.
        peer.roster.load(restored, teamIds);
        peer.roster.rebuildTeam(team);
    } else {
        // Legacy save: the team is the whole roster, all active.
        for (const saved of data.team) {
            const character = restoreCharacter(saved);
            restored.push(character);
            activeIds.push(character.id);
            team.addCharacter(character);
        }
        peer.roster.load(restored, activeIds);
    }

    for (const slot of data.inventory) {
        if (!peer.itemTable.has(slot.itemId)) continue;
        const item = peer.itemTable.createItem(slot.itemId);
        team.inventory.addItem(item, slot.totalQuantity);
        team.inventory.consumeAvailable(slot.itemId, slot.totalQuantity - slot.quantity);
    }
    team.gold = data.gold;

    // A save from before the act content existed restores no characters
    // at all: seed the act-1 world so the game is playable instead of an
    // empty shell.
    if (peer.roster.all().length === 0) {
        const fresh = createInitialWorld();
        peer.roster.load(fresh.roster, fresh.team.getAll().map((character) => character.id));
        peer.roster.rebuildTeam(team);
        team.gold = fresh.team.gold;
    }

    peer.setTeam(team);

    // Places change between worlds: an unknown saved place falls back to
    // the act start instead of crashing the UI.
    peer.setCurrentPlaceId(PLACES.some((place) => place.id === data.currentPlaceId) ?
        data.currentPlaceId :
        ACT1.startPlaceId);
    peer.setUnlocked(new Set(data.unlocked));

    // The story spine: hidden places and the engine's memory.
    peer.setStoryHidden(new Set(data.storyHiddenPlaces ?? []));
    if (data.story) peer.story.restore(data.story);

    // npcs: the places define which npcs exist; the save only carries
    // their hp/alive state and which world npcs were permanently
    // removed. World npcs added after the save was made appear at full hp.
    const worldNpcs = buildNpcsFromPlaces(PLACES).npcs;
    const savedById = new Map(data.npcs.map((npc) => [npc.id, npc]));
    const removed = new Set<string>(data.removedNpcs ?? []);

    if (!data.removedNpcs) {
        // Legacy save: removed world npcs are the ones missing from the
        // save whose character joined the team (recruits).
        const activeTeamIds = new Set(data.team.map((character) => character.id));
        for (const [, list] of worldNpcs) {
            for (const npc of list) {
                if (!savedById.has(npc.id) && activeTeamIds.has(npc.id)) removed.add(npc.id);
            }
        }
    }

    for (const [placeId, list] of worldNpcs) {
        worldNpcs.set(placeId, list.filter((npc) => !removed.has(npc.id)));
    }
    peer.setNpcs(worldNpcs);

    // Applies the saved npc state: battle damage plus what the npc
    // became between fights, so a rematch faces the same opponent.
    const applySavedNpc = (npc: NPC, saved: SavedNpc): void => {
        npc.character.stats.hp = saved.hp;
        npc.character.stats.isAlive = saved.isAlive;
        if (saved.level !== undefined) npc.character.experience.level = saved.level;
        if (saved.currentXp !== undefined) npc.character.experience.currentXp = saved.currentXp;
        if (saved.stats) {
            const stats = saved.stats;
            if (stats.attack !== undefined) npc.character.stats.attack = stats.attack;
            if (stats.defence !== undefined) npc.character.stats.defence = stats.defence;
            if (stats.magicDefence !== undefined) npc.character.stats.magicDefence = stats.magicDefence;
            if (stats.speed !== undefined) npc.character.stats.speed = stats.speed;
            if (stats.magic !== undefined) npc.character.stats.magic = stats.magic;
            if (stats.critChance !== undefined) npc.character.stats.critChance = stats.critChance;
            if (stats.critMultiplier !== undefined) npc.character.stats.critMultiplier = stats.critMultiplier;
        }
    };

    for (const npc of peer.allNpcs()) {
        const saved = savedById.get(npc.id);
        if (saved) applySavedNpc(npc, saved);
    }

    // In-roster people share their character with the roster entry, so
    // the world shows exactly the owned character's state. Old saves
    // self-heal when the restored character has nothing equipped.
    for (const [, list] of peer.npcs) {
        for (const npc of list) {
            const rosterCharacter = peer.roster.character(npc.id);
            if (!rosterCharacter) continue;
            if (equippedItemsOf(rosterCharacter).length === 0) {
                // Old saves self-heal by re-applying the content
                // equipment — except weapons the held job cannot wield.
                const heldJob = heldJobOf(rosterCharacter);
                for (const item of equippedItemsOf(npc.character)) {
                    if (
                        item.definition.slot === 'weapon' &&
                        heldJob &&
                        !heldJob.allowsWeapon(item.definition.weaponType)
                    ) {
                        continue;
                    }
                    const instance = peer.itemTable.createItem(item.id);
                    if (instance.definition.slot) {
                        rosterCharacter.equipment.equipOrReplace(instance, rosterCharacter);
                    } else {
                        equipInto(rosterCharacter, firstFreeHole(rosterCharacter), instance);
                    }
                }
                migrateLegacyEquipment(rosterCharacter);
            }
            npc.character = rosterCharacter;
        }
    }

    // MISSIONS move people around (npcMoves): honor the saved placements.
    for (const saved of data.npcs) {
        if (!peer.npcs.has(saved.placeId)) continue; // place is gone
        const npc = peer.findNpc(saved.id);
        if (!npc) continue;
        const inSavedPlace = peer.npcsAt(saved.placeId).some((entry) => entry.id === npc.id);
        if (!inSavedPlace) peer.moveNpc(saved.id, saved.placeId);
    }

    for (const saved of data.npcs) {
        if (peer.findNpc(saved.id)) continue;
        // A dynamically spawned special encounter.
        const special = peer.specials.find((entry) => entry.id === saved.id);
        if (!special) continue;
        const npc = buildSpecialNpc(special);
        applySavedNpc(npc, saved);
        const list = peer.npcs.get(saved.placeId) ?? [];
        list.push(npc);
        peer.npcs.set(saved.placeId, list);
    }

    for (const entry of data.encounters) {
        peer.setEncounterVictories(entry.placeId, entry.victories);
    }
    peer.setSpawnedSpecials(new Set(data.spawnedSpecials));

    for (const entry of data.skillTrees) {
        const tree = peer.skillTreeOf(entry.characterId);
        if (tree) {
            for (const nodeId of entry.learned) {
                tree.learned.add(nodeId);
            }
        }
    }

    // The known-skill memory: restore what the save carries, then
    // backfill from the party.
    peer.setKnownSkills(new Set(data.knownSkills ?? []));
    peer.syncKnownSkills();

    peer.missions.load(data.missions ?? []);
    if (data.missionBoard && data.missionBoard.length > 0) {
        peer.missions.loadBoard(data.missionBoard);
    }
    peer.calendar.restore(data.calendarDay ?? 0);

    // Fainting: restore the fallen records, keep them out of the active
    // party, re-apply carry penalties, and expire anyone whose week ran.
    peer.faints.restore(data.fainted ?? [], data.deceased ?? []);
    for (const entry of peer.faints.all()) {
        if (!peer.roster.character(entry.characterId)) continue;
        peer.roster.deactivate(entry.characterId);
        if (entry.carriedBy) {
            const carrier = peer.team.getCharacter(entry.carriedBy) ??
                peer.roster.character(entry.carriedBy);
            if (carrier) applyCarryStatus(carrier);
        }
    }
    peer.roster.rebuildTeam(team);
    peer.expireCorpses();

    // A mid-mission story beat (dialogue + queued battle) survives a
    // load: replay the lines and re-queue the battle that follows.
    for (const runner of peer.missions.activeMissions()) {
        const step = runner.current();
        if (!step || step.kind !== 'dialogue' || !step.battle) continue;
        peer.queueDialogueBeat(runner, step, (lines) => peer.pushMessages(lines));
    }

    // MISSIONS generate people (unitSpawns): re-apply them for active
    // missions, so a save/load never loses the generated units.
    peer.ensureMissionUnits();
    // Rebuild the flag registry from the save and the mission snapshots.
    peer.flags.restore(data.flags ?? []);
    for (const flag of peer.missions.allFlags()) {
        peer.flags.set(flag);
    }
    peer.shops.restore(data.shops ?? []);
    peer.restoreTransportMissions(data.transportMissions ?? []);
    peer.restoreReprisals(data.reprisals ?? []);
}
