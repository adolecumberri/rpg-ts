import { PLACE_IDS } from './constants/placeIds';
import { Character, Team } from '../../src';
import type { NPC, NPCDefinition, Place } from './types';
import type { Mission } from './missions';
import { DEFAULT_ITEM_TABLE } from './items';
import { FLAGS } from './constants/storyFlags';
import { MISSIONS } from './constants/missions';
import {
    ADVENTURER_JOB,
    JOB_LEVEL_CAP,
    JOB_XP_PER_LEVEL,
    SOLDIER_JOB,
    jobById,
    jobProgressOf,
} from './jobs';
import { JOBS_ID } from './types/jobs';
import { START_CONFIG } from './config/start_config';
import { characterGenerator } from './generators/characterGenerator';
import { defaultSlotForItem, equipInto } from './equipment/loadout';



export const PLACES: Place[] = [
    {
        id: PLACE_IDS.CAMP,
        name: 'Order Camp',
        description: 'The Order Army camp: you were recruited here with eleven other farmers.',
        regionId: 'fergel_este',
        position: { x: 120, y: 260 },
        actions: [
            { id: 'camp_board', label: 'Missions', kind: 'mission_board', icon: '' },
            { id: 'camp_shop_action', label: 'Shop', kind: 'shop', shopId: 'camp_shop', icon: '' },
            { id: 'camp_look', label: 'Look around', kind: 'look_around', icon: '' },
        ],
        connections: [],
        npcs: [],
    },
    {
        id: PLACE_IDS.FARM,
        name: "The Lord's Farm",
        subtitle: 'Barony Domain',
        description: 'A farm in El Fergel, a southern country. You were bought by the lord and work his land.',
        regionId: 'fergel_este',
        position: { x: 300, y: 260 },
        // Locked by default: its own flag opens it (the story's).
        lockedByFlag: FLAGS.FARM_UNLOCKED,
        actions: [],
        connections: [
            { label: 'Hay Field', to: PLACE_IDS.HAY_FIELD, },
            { label: 'Order Camp', to: PLACE_IDS.CAMP, },
        ],
        npcs: [],
    },
    {
        id: PLACE_IDS.HAY_FIELD,
        name: 'Hay Field',
        description: 'Golden fields where the hay grows. Arturo works here.',
        regionId: 'fergel_este',
        position: { x: 600, y: 260 },
        // Locked by default: its own flag opens it.
        lockedByFlag: FLAGS.HAY_FIELD_UNLOCKED,
        actions: [{ id: 'hay_look', label: 'Look around', kind: 'look_around', icon: '🔍' }],
        connections: [{ label: "The Lord's Farm", to: PLACE_IDS.FARM, }],
        npcs: [],
        menu: false,
    },
    // ------------------------------------------------------------------
    // The rest of Fergel Este: general locations of the region. Each
    // place carries its OWN unlock flag (the story opens them one by
    // one); the faro is the future border crossing to Islas.
    // ------------------------------------------------------------------
    {
        id: PLACE_IDS.FERGEL_NORTH_SETTLEMENT,
        name: 'North Settlement',
        description: 'The northern settlement of El Fergel.',
        regionId: 'fergel_este',
        lockedByFlag: FLAGS.NORTH_SETTLEMENT_UNLOCKED,
        actions: [
            { id: 'ns_board', label: 'Missions', kind: 'mission_board', icon: '' },
            { id: 'ns_shop', label: 'Shop', kind: 'shop', shopId: 'north_settlement_shop', icon: '' },
            { id: 'ns_look', label: 'Look around', kind: 'look_around', icon: '🔍' },
        ],
        connections: [],
        npcs: [],
    },
    {
        id: PLACE_IDS.PLAYA_SUR,
        name: 'Playa Sur',
        description: 'The southern beach of the region.',
        regionId: 'fergel_este',
        // Locked by default: its own flag opens it.
        lockedByFlag: FLAGS.SOUTH_BEACH_UNLOCKED,
        actions: [{ id: 'playa_look', label: 'Look around', kind: 'look_around', icon: '🔍' }],
        connections: [],
        npcs: [],
    },
    {
        id: PLACE_IDS.EAST_FIELD,
        name: 'East Field',
        description: 'The eastern fields, open from the start.',
        regionId: 'fergel_este',
        actions: [{ id: 'east_look', label: 'Look around', kind: 'look_around', icon: '🔍' }],
        connections: [],
        npcs: [],
        // The caza menor's first pack charges the squad on arrival.
        arrival: { missionId: 'caza_menor', chatId: 'caza_arrival', fightId: 'boar_trio' },
    },
    {
        id: PLACE_IDS.FERGEL_FARO,
        name: 'Faro',
        description: 'The lighthouse on the region border. Ships leave from here.',
        regionId: 'fergel_este',
        // A locked place: visible on the map but closed until its own
        // flag opens it. The future border crossing to the islands.
        lockedByFlag: FLAGS.FARO_UNLOCKED,
        actions: [{ id: 'faro_look', label: 'Look around', kind: 'look_around', icon: '🔍' }],
        connections: [],
        npcs: [],
    },
];

// TODO: esto puede sustituirse por mapeo del array.
export const PLACES_BY_ID: Record<string, Place> = PLACES.reduce((acc: Record<string, Place>, place) => {
    acc[place.id] = place;
    return acc;
}, {});

export type BuiltNpcs = {
    npcs: Map<string, NPC[]>;
    rosterCharacters: Character[];
};

/**
 * Builds the live npcs of every place from their stored definitions,
 * and collects the characters that join the player's roster.
 */
export function buildNpcsFromPlaces(places: Place[]): BuiltNpcs {
    const npcs = new Map<string, NPC[]>();
    const rosterCharacters: Character[] = [];
    const seenIds = new Set<string>();

    for (const place of places) {
        const list: NPC[] = [];

        for (const def of place.npcs) {
            if (seenIds.has(def.id)) {
                console.warn(`Duplicate NPC id "${def.id}" in place "${place.id}"`);
            }
            seenIds.add(def.id);

            const character = buildCharacter(def);
            list.push(toNpc(def, character));
            if (def.inRoster) rosterCharacters.push(character);
        }

        npcs.set(place.id, list);
    }

    return { npcs, rosterCharacters };
}

/**
 * The generator owns the construction: level, base, growth and (when a
 * job is passed) the job identity, bonuses and battle row.
 *
 * Hand-written stats are authoritative: they are passed as overrides,
 * applied on top of the leveled profile, and the job bonuses then stack
 * on top of them, same as before.
 */
function buildCharacter(def: NPCDefinition): Character {
    const job = def.jobId ? jobById(def.jobId) : undefined;
    if (def.jobId && !job) {
        console.warn(`NPC "${def.id}": unknown job "${def.jobId}"`);
    }

    const character = characterGenerator({
        id: def.id,
        name: def.name,
        portrait: def.portrait,
        level: def.level ?? 1,
        stats: def.stats,
        ...(job ? { job } : { profile: { base: {}, ratios: {} } }),
    });

    equipStarterGear(character, def);
    return character;
}

/** Starting equipment (the recruits wear their class weapons). */
function equipStarterGear(character: Character, def: NPCDefinition): void {
    for (const itemId of def.equipment ?? []) {
        if (!DEFAULT_ITEM_TABLE.has(itemId)) {
            console.warn(`NPC "${def.id}": unknown item "${itemId}"`);
            continue;
        }
        const item = DEFAULT_ITEM_TABLE.createItem(itemId);
        const slot = defaultSlotForItem(character, item);
        if (!slot) continue;
        equipInto(character, slot, item);
    }
    // sickles stay legacy).
}

/** The live NPC record: the definition's runtime fields plus the character. */
function toNpc(def: NPCDefinition, character: Character): NPC {
    return {
        id: def.id,
        character,
        talk: def.talk,
        xpReward: def.xpReward ?? 0,
        goldReward: def.goldReward ?? 0,
        level: def.level,
        customXp: def.customXp,
        recruitOnDefeat: def.recruitOnDefeat,
        dropTable: def.dropTable,
        respawns: def.respawns,
        group: def.group,
    };
}

/**
 * A fresh Act 1 world: the recruit (generated with the soldier job at
 * level 5 — the branch choice may re-job them),
 * no weapon and no items; the camp people and the missions.
 */
export type InitialWorld = {
    team: Team;
    npcs: Map<string, NPC[]>;
    roster: Character[];
};

export function createInitialWorld(): InitialWorld {
    const team = new Team();
    // The player is a standard generated character: the soldier job at
    // level 5 (job bonuses, growth profile and the level-up wiring all
    // come from the generator).
    const player = characterGenerator({
        job: ADVENTURER_JOB,
        level: 5,
        id: 'player',
        name: 'Player',
    });
    team.addCharacter(player);

    // Test character for job-change verification: Lv.20 Soldier with Soldier,
    // Archer, and Mage all unlocked/held at job level 7.
    const testHero = characterGenerator({
        job: SOLDIER_JOB,
        level: 20,
        id: 'test_hero',
        name: 'Test Hero',
        jobLevel: JOB_LEVEL_CAP,
    });
    const testJobIds = [JOBS_ID.SOLDIER_JOB, JOBS_ID.ARCHER_JOB, JOBS_ID.MAGE_JOB] as const;
    testHero.heldJobs = [...testJobIds];
    for (const jobId of testJobIds) {
        const progress = jobProgressOf(testHero, jobId);
        progress.xp = (JOB_LEVEL_CAP - 1) * JOB_XP_PER_LEVEL;
        progress.mastered = true;
        progress.pendingPicks = jobById(jobId)?.progression?.enhancementAt?.length ?? 0;
    }
    team.addCharacter(testHero);

    team.gold = START_CONFIG.startingGold;

    for (const itemId of START_CONFIG.startingItems) {
        if (!DEFAULT_ITEM_TABLE.has(itemId)) continue;
        team.inventory.addItem(DEFAULT_ITEM_TABLE.createItem(itemId), 1);
    }

    const { npcs, rosterCharacters } = buildNpcsFromPlaces(PLACES);
    return { team, npcs, roster: [player, testHero, ...rosterCharacters] };
}

/**
 * The missions of the current world: the global mission dictionary
 * (constants/missions.ts) — the single source of truth. The act-1
 * story missions are offered on the camp board.
 */
export function createInitialMissions(): Mission[] {
    return Object.values(MISSIONS);
}
