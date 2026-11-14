import { WorldSession } from '../worldTest/core/session';
import { ReprisalRegistry } from '../worldTest/core/missions/transport/reprisal';

describe('reprisals', () => {
    it('fires once per place and stays consumed', () => {
        const registry = new ReprisalRegistry();
        const entry = registry.create({ instanceId: 'run#1', placeId: 'camp', createdDay: 4 });
        expect(registry.at('camp')?.reprisalId).toBe(entry.reprisalId);
        expect(registry.consume(entry.reprisalId)).toBe(true);
        expect(registry.at('camp')).toBeUndefined();
        expect(registry.consume(entry.reprisalId)).toBe(false);
    });

    it('round-trips through a snapshot', () => {
        const registry = new ReprisalRegistry();
        registry.create({ instanceId: 'run#1', placeId: 'camp', createdDay: 4 });
        const restored = new ReprisalRegistry();
        restored.restore(registry.snapshot());
        expect(restored.pending()).toHaveLength(1);
    });

    it('fleeing a transport mission creates a reprisal at its origin', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        const run = session.startTransportMissionAt('camp')!;
        session.cancelTransportMission(run.instanceId, 'fled');

        expect(session.reprisals.at('camp')?.instanceId).toBe(run.instanceId);
        expect(session.reprisals.at('camp')?.battleId).toBe('camp_reprisal');

        const restored = WorldSession.fromSave(session.exportSave());
        expect(restored.reprisals.at('camp')?.instanceId).toBe(run.instanceId);
    });

    it('arms the reprisal when the player enters its place', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        const run = session.startTransportMissionAt('camp')!;
        session.cancelTransportMission(run.instanceId, 'fled');

        const entry = session.travel('camp');
        expect(entry.ok).toBe(true);
        const request = session.takeMissionBattleRequest();
        expect(request?.fightId).toBe('camp_reprisal');
        expect(request?.missionTransport).toBe(false);
        expect(session.reprisals.at('camp')).toBeUndefined();
    });

    it('steals 200 gold on a reprisal defeat and returns to its place', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 300;
        session.applyReprisalLoss('camp');
        expect(session.team.gold).toBe(100);
        expect(session.currentPlaceId).toBe('camp');
    });
});
