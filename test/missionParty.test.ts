import { Character, Stats } from '../src';
import { MissionParty } from '../worldTest/core/missions/transport/party';
import { settleMissionBattle } from '../worldTest/core/missions/transport/settlement';

function character(id: string, hp: number, totalHp = 100): Character {
    return new Character({ id, stats: new Stats({ hp, totalHp, mana: 5, totalMana: 30 }) });
}

describe('mission party vitals', () => {
    it('snapshots world vitals, starts full and restores them afterwards', () => {
        const player = character('player', 40);
        const party = new MissionParty([{ character: player, owner: 'player' }]);

        party.start();
        expect(player.stats.hp).toBe(100);

        player.stats.hp = 12;
        party.restoreWorld();
        expect(player.stats.hp).toBe(40);
        expect(player.missionRole).toBeUndefined();
    });

    it('exposes a throwaway Team and stamps the hidden role', () => {
        const player = character('player', 100);
        const npc = character('npc', 100);
        const party = new MissionParty([
            { character: player, owner: 'player' },
            { character: npc, owner: 'missionNpc' },
        ]);
        expect(party.team.getAll()).toHaveLength(2);
        expect(player.missionRole).toBe('player');
        expect(npc.missionRole).toBe('missionNpc');
    });

    it('revives a downed mission NPC at 25% at the waypoint', () => {
        const npc = character('npc', 100);
        const party = new MissionParty([{ character: npc, owner: 'missionNpc' }]);
        party.start();
        npc.stats.hp = 0;

        party.recoverAtWaypoint();
        expect(npc.stats.hp).toBe(25);
    });

    it('revives a downed player at 25% after battle', () => {
        const player = character('player', 100);
        const party = new MissionParty([{ character: player, owner: 'player' }]);
        party.start();
        player.stats.hp = 0;

        party.revivePlayers();
        expect(player.stats.hp).toBe(25);
    });

    it('heals living members 10% and grants 2 mana without exceeding caps', () => {
        const player = character('player', 100);
        const party = new MissionParty([{ character: player, owner: 'player' }]);
        party.start();
        player.stats.hp = 80;
        player.stats.mana = 29;

        party.recoverAtWaypoint();
        expect(player.stats.hp).toBe(90);
        expect(player.stats.mana).toBe(30);
    });

    it('reports a wipe only when every member is down', () => {
        const a = character('a', 100);
        const b = character('b', 100);
        const party = new MissionParty([
            { character: a, owner: 'player' },
            { character: b, owner: 'missionNpc' },
        ]);
        party.start();
        a.stats.hp = 0;
        expect(party.allDown()).toBe(false);

        b.stats.hp = 0;
        expect(party.allDown()).toBe(true);
    });
});

describe('mission battle settlement', () => {
    it('a full wipe fails before any revive', () => {
        const player = character('player', 100);
        const npc = character('npc', 100);
        const party = new MissionParty([
            { character: player, owner: 'player' },
            { character: npc, owner: 'missionNpc' },
        ]);
        party.start();
        player.stats.hp = 0;
        npc.stats.hp = 0;

        const result = settleMissionBattle(party, 'lost');
        expect(result.wiped).toBe(true);
        expect(result.escortLost).toBe(false);
        expect(player.stats.hp).toBe(0);
    });

    it('revives only downed players when the party survived', () => {
        const player = character('player', 100);
        const npc = character('npc', 100);
        const party = new MissionParty([
            { character: player, owner: 'player' },
            { character: npc, owner: 'missionNpc' },
        ]);
        party.start();
        player.stats.hp = 0;

        const result = settleMissionBattle(party, 'won');
        expect(result).toEqual({ wiped: false, fled: false, escortLost: false, revivedPlayers: 1 });
        expect(player.stats.hp).toBe(25);
    });

    it('fleeing never revives the party', () => {
        const player = character('player', 100);
        const party = new MissionParty([{ character: player, owner: 'player' }]);
        party.start();
        player.stats.hp = 0;

        expect(settleMissionBattle(party, 'fled')).toMatchObject({ fled: true, revivedPlayers: 0 });
        expect(player.stats.hp).toBe(0);
    });
});

describe('escort failure', () => {
    it('fails the mission as soon as an escort is down', () => {
        const player = character('player', 100);
        const escort = character('escort', 30);
        const party = new MissionParty([
            { character: player, owner: 'player' },
            { character: escort, owner: 'escort' },
        ]);
        party.start();
        escort.stats.hp = 0;

        const result = settleMissionBattle(party, 'won');
        expect(result.escortLost).toBe(true);
        expect(result.wiped).toBe(false);
        expect(player.stats.hp).toBe(100);
    });
});
