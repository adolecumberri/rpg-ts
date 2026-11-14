import { Character, Stats } from '../src';
import { MissionParty } from '../worldTest/core/missions/transport/party';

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
