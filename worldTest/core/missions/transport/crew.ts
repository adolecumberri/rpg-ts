import { Character, Stats } from '../../../../src';
import type { ItemDefinition, TeamPosition } from '../../../../src';
import { AI_PROFILES } from '../../combat/combatAi';
import { ITEMS } from '../../constants/items';
import type { ItemId } from '../../constants/items';
import { characterGenerator } from '../../generators/characterGenerator';
import { levelNear } from '../../generators/battleGenerator';
import { jobById } from '../../jobs/rules';
import { JOBS_ID } from '../../types/jobs';
import { MIN_LEVEL } from '../../types/level';
import type { Level } from '../../types/level';
import type { MissionPartyMember } from './party';
import type {
    TransportEscortDefinition,
    TransportMissionDefinition,
    TransportNpcDefinition,
} from './types';

function itemRef(id?: ItemId): ItemDefinition | undefined {
    return id ? (ITEMS as Record<string, ItemDefinition>)[id] : undefined;
}

function defaultAiForJob(jobId?: string) {
    if (jobId === JOBS_ID.SOLDIER_JOB) return AI_PROFILES.guardian;
    if (jobId === JOBS_ID.ARCHER_JOB) return AI_PROFILES.archer;
    if (jobId === JOBS_ID.MAGE_JOB) return AI_PROFILES.mage;
    return AI_PROFILES.brute;
}

function defaultCrewLevel(missionLevel: Level | undefined, offset: number): Level {
    if (missionLevel === undefined) return MIN_LEVEL;
    return levelNear(missionLevel, offset);
}

function buildCrewCharacter(
    spec: TransportNpcDefinition | TransportEscortDefinition,
    id: string,
    defaultLevel: Level,
    defaultPosition?: TeamPosition,
): Character {
    const position = spec.position ?? defaultPosition;
    const level = spec.level ?? defaultLevel;

    if (spec.jobId) {
        const job = jobById(spec.jobId);
        if (!job) {
            throw new Error(`Unknown job '${spec.jobId}' for transport crew '${spec.id}'.`);
        }
        const stats = spec.hp !== undefined ? { hp: spec.hp, totalHp: spec.hp } : undefined;
        return characterGenerator({
            job,
            level,
            id,
            name: spec.name,
            portrait: spec.portrait,
            position,
            ai: defaultAiForJob(spec.jobId),
            stats,
            hand: itemRef(spec.equipment?.hand),
            secondHand: itemRef(spec.equipment?.secondHand),
            armor: itemRef(spec.equipment?.armor),
            accessories: (spec.equipment?.accessories ?? [])
                .map((entry) => itemRef(entry))
                .filter((entry): entry is ItemDefinition => Boolean(entry)),
        });
    }

    const character = new Character({
        id,
        name: spec.name,
        stats: new Stats({
            hp: spec.hp,
            totalHp: spec.hp,
            mana: 0,
            totalMana: 0,
            attack: spec.attack ?? 6,
            magic: spec.magic ?? 0,
            defence: spec.defence ?? 4,
            magicDefence: spec.magicDefence ?? 3,
            speed: spec.speed ?? 8,
        }),
    });
    if (level > 1) {
        character.experience.level = level;
    }
    if (spec.portrait) {
        character.portraitId = spec.portrait;
    }
    character.position = position ?? 'front';
    return character;
}

/**
 * Single source of truth for building a transport mission's non-player crew
 * (NPC guards and escorted VIPs). Used both when launching a run in WorldSession
 * and when previewing the expedition in Party Select so displayed stats always
 * match combat 1:1.
 */
export function buildTransportCrew(
    definition: TransportMissionDefinition,
    instancePrefix?: string,
): MissionPartyMember[] {
    const crew: MissionPartyMember[] = [];
    const npcDefaultLevel = defaultCrewLevel(definition.level, 0);
    const escortDefaultLevel = defaultCrewLevel(definition.level, -1);
    for (const npc of definition.npcs ?? []) {
        const id = instancePrefix ? `${instancePrefix}:npc:${npc.id}` : `npc:${npc.id}`;
        const character = buildCrewCharacter(npc, id, npcDefaultLevel);
        crew.push({
            character,
            owner: 'missionNpc',
            position: character.position,
        });
    }
    for (const escort of definition.escorts ?? []) {
        const id = instancePrefix ? `${instancePrefix}:escort:${escort.id}` : `escort:${escort.id}`;
        const character = buildCrewCharacter(escort, id, escortDefaultLevel, 'back');
        crew.push({
            character,
            owner: 'escort',
            position: character.position,
        });
    }
    return crew;
}
