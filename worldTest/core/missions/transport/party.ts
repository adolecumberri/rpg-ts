import { Team } from '../../../../src';
import type { Character } from '../../../../src';
import type { TeamPosition } from '../../../../src';

// ---------------------------------------------------------------------------
// The temporary crew of one travel mission. Player members are references to
// the real Characters; mission NPCs/escorts are ephemeral. This class owns
// mission-scoped HP/mana and the recovery rules, not gold or inventory.
// ---------------------------------------------------------------------------

export type MissionPartyOwner = 'player' | 'missionNpc' | 'escort';

export type MissionPartyMember = {
    character: Character;
    owner: MissionPartyOwner;
    // Mission row override (escorts default to the back row).
    position?: TeamPosition;
    // World values saved when the run starts; restored when it ends.
    worldHp?: number;
    worldMana?: number;
};

export class MissionParty {
    private readonly members: MissionPartyMember[];
    // A throwaway Team for the mission screen and combat. It is never
    // registered in the roster, so it cannot leak into the world save.
    readonly team: Team;

    constructor(members: MissionPartyMember[]) {
        this.members = members.map((member) => ({ ...member }));
        for (const member of this.members) member.character.missionRole = member.owner;
        this.team = new Team({ id: 'mission', members: this.members.map((member) => member.character) });
    }

    all(): MissionPartyMember[] {
        return [...this.members];
    }

    players(): Character[] {
        return this.members
            .filter((member) => member.owner === 'player')
            .map((member) => member.character);
    }

    characters(): Character[] {
        return this.members.map((member) => member.character);
    }

    /** Snapshot world vitals and reset the party to full HP for the run. */
    start(): void {
        for (const member of this.members) {
            member.worldHp = member.character.stats.hp;
            member.worldMana = member.character.stats.mana;
            member.character.stats.hp = member.character.stats.totalHp;
            member.character.stats.isAlive = 1;
        }
    }

    /** At each waypoint: revive downed NPCs at 25%, heal the living 10%/+2. */
    recoverAtWaypoint(): void {
        for (const member of this.members) {
            const stats = member.character.stats;
            if (stats.hp <= 0) {
                if (member.owner === 'missionNpc') {
                    stats.hp = Math.max(1, Math.ceil(stats.totalHp * 0.25));
                    stats.isAlive = 1;
                }
                continue;
            }
            stats.hp = Math.min(stats.totalHp, stats.hp + Math.ceil(stats.totalHp * 0.10));
            stats.mana = Math.min(stats.totalMana, stats.mana + 2);
        }
    }

    /** A player character revives after a won/lost battle at 25% max HP. */
    revivePlayers(): void {
        for (const member of this.members) {
            const stats = member.character.stats;
            if (member.owner === 'player' && stats.hp <= 0) {
                stats.hp = Math.max(1, Math.ceil(stats.totalHp * 0.25));
                stats.isAlive = 1;
            }
        }
    }

    allDown(): boolean {
        return this.members.every((member) => member.character.stats.hp <= 0);
    }

    /** End the run and restore the player's pre-mission world vitals. */
    restoreWorld(): void {
        for (const member of this.members) {
            if (member.owner !== 'player') continue;
            if (member.worldHp !== undefined) member.character.stats.hp = member.worldHp;
            if (member.worldMana !== undefined) member.character.stats.mana = member.worldMana;
            member.character.stats.isAlive = member.character.stats.hp > 0 ? 1 : 0;
            member.character.missionRole = undefined;
        }
    }
}
