import { WorldSession } from '../worldTest/core/session';
import { TransportMissionService } from '../worldTest/core/missions/transport/service';
import { applyCargoDelta, gradeCargo } from '../worldTest/core/missions/transport/delivery';
import type {
    TransportCargoState,
    TransportMissionDefinition,
} from '../worldTest/core/missions/transport/types';

function mission(overrides: Partial<TransportMissionDefinition> = {}): TransportMissionDefinition {
    return {
        id: 'run',
        title: 'Run',
        originPlaceId: 'camp',
        destinationPlaceId: 'north',
        waypoints: ['wp_1'],
        sequence: ['nada'],
        cargo: { maxQuantity: 10 },
        rewards: { perfect: 120, good: 80, bad: 40 },
        commission: 20,
        ...overrides,
    };
}

function serviceFor(...missions: TransportMissionDefinition[]): {
    service: TransportMissionService;
    gold: () => number;
    granted: { itemId: string; quantity: number }[];
} {
    let gold = 100;
    const granted: { itemId: string; quantity: number }[] = [];
    const service = new TransportMissionService({
        gold: () => gold,
        spendGold: (amount) => {
            if (gold < amount) return false;
            gold -= amount;
            return true;
        },
        addGold: (amount) => {
            gold = Math.max(0, gold + amount);
        },
        addItem: (itemId, quantity) => {
            granted.push({ itemId, quantity });
            return true;
        },
        day: () => 3,
    });
    for (const entry of missions) service.register(entry);
    return { service, gold: () => gold, granted };
}

describe('transport mission engine', () => {
    it('rejects a sequence whose length does not match the waypoints', () => {
        const { service } = serviceFor();
        expect(() => service.register(mission({ sequence: [] }))).toThrow('sequence length');
    });

    it('rejects duplicate waypoints and unknown sequence keys', () => {
        const { service } = serviceFor();
        expect(() => service.register(mission({ waypoints: ['wp_1', 'wp_1'], sequence: ['nada', 'nada'] }))).toThrow('unique');
        expect(() => service.register(mission({ sequence: ['invented'] as unknown as ['nada'] }))).toThrow('unknown sequence key');
    });

    it('rejects an event authored on a non-waypoint id', () => {
        const { service } = serviceFor();
        expect(() => service.register(mission({ events: { nowhere: { message: 'x' } } }))).toThrow('not a waypoint');
    });

    it('charges the commission once and refuses a second accept', () => {
        const { service, gold } = serviceFor(mission());
        expect(service.accept('run').ok).toBe(true);
        expect(gold()).toBe(80);
        expect(service.accept('run').ok).toBe(false);
        expect(gold()).toBe(80);
    });

    it('fires only the FIFO head per origin', () => {
        const { service } = serviceFor(
            mission({ id: 'first' }),
            mission({ id: 'second' }),
        );
        service.accept('first');
        service.accept('second');

        expect(service.headAt('camp')?.missionId).toBe('first');
        expect(service.pendingAt('camp').map((entry) => entry.missionId)).toEqual(['first', 'second']);
        expect(service.enterHeadAt('camp')?.missionId).toBe('first');
        expect(service.headAt('camp')?.missionId).toBe('second');
    });

    it('walks one waypoint and delivers a perfect load', () => {
        const { service } = serviceFor(mission());
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;

        expect(service.advance(instance.instanceId)).toMatchObject({ ok: true, done: true });
        const delivered = service.deliver(instance.instanceId);
        expect(delivered.ok).toBe(true);
        if (!delivered.ok) return;
        expect(delivered.delivery).toEqual({
            grade: 'perfect',
            completed: true,
            rewardGold: 120,
        });
        expect(service.accept('run').ok).toBe(true); // repeatable after finish
    });

    it('grades good, deficient and failed cargo at their boundaries', () => {
        const rewards = { perfect: 120, good: 80, bad: 40 };
        const cargo = (integrity: number, quantity: number): TransportCargoState => ({
            integrity,
            quantity,
            maxQuantity: 10,
        });

        expect(gradeCargo(cargo(90, 10), rewards).grade).toBe('perfect');
        expect(gradeCargo(cargo(70, 8), rewards).grade).toBe('good');
        expect(gradeCargo(cargo(70, 7), rewards).grade).toBe('deficient');
        expect(gradeCargo(cargo(49, 10), rewards).grade).toBe('failed');
        expect(gradeCargo(cargo(100, 4), rewards).grade).toBe('failed');
    });

    it('clamps cargo deltas to the authored bounds', () => {
        const cargo = { integrity: 95, quantity: 9, maxQuantity: 10 };
        expect(applyCargoDelta(cargo, { integrity: 20, quantity: 20 })).toEqual({
            integrity: 100,
            quantity: 10,
            maxQuantity: 10,
        });
        expect(applyCargoDelta(cargo, { integrity: -200, quantity: -200 })).toEqual({
            integrity: 0,
            quantity: 0,
            maxQuantity: 10,
        });
    });

    it('applies authored waypoint cargo effects before delivery', () => {
        const { service } = serviceFor(mission({
            events: { wp_1: { cargo: { integrity: -20 }, message: 'A wheel breaks.' } },
        }));
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;

        const advanced = service.advance(instance.instanceId);
        expect(advanced.ok && advanced.message).toBe('A wheel breaks.');
        expect(instance.cargo.integrity).toBe(80);

        const delivered = service.deliver(instance.instanceId);
        expect(delivered.ok && delivered.delivery.grade).toBe('good');
    });

    it('applies gold and skip effects from a waypoint event', () => {
        const { service, gold } = serviceFor(mission({
            waypoints: ['wp_1', 'wp_2'],
            sequence: ['nada', 'nada'],
            events: { wp_1: { gold: -10, skip: 1 } },
        }));
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;

        const advanced = service.advance(instance.instanceId);
        expect(advanced.ok && advanced.done).toBe(true);
        expect(instance.cursor).toBe(2);
        expect(gold()).toBe(70);
    });

    it('only applies an event when its party requirement is met', () => {
        const { service, gold } = serviceFor(
            mission({ id: 'solo', events: { wp_1: { requires: { minPlayers: 2 }, gold: -10 } } }),
            mission({ id: 'group', events: { wp_1: { requires: { minPlayers: 2 }, gold: -10 } } }),
        );
        service.accept('solo');
        const solo = service.enterHeadAt('camp')!;
        service.advance(solo.instanceId, { partySize: 1 });
        expect(gold()).toBe(80);

        service.accept('group');
        const group = service.enterHeadAt('camp')!;
        service.advance(group.instanceId, { partySize: 2 });
        expect(gold()).toBe(50);
    });

    it('checks item requirements against the supplied inventory', () => {
        const { service, gold } = serviceFor(mission({
            events: { wp_1: { requires: { item: { itemId: 'rope', quantity: 1 } }, gold: -10 } },
        }));
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;
        service.advance(instance.instanceId, { itemCount: () => 0 });
        expect(service.instance(instance.instanceId)?.cursor).toBe(1);
        expect(gold()).toBe(80);
    });

    it('grants items from a waypoint event', () => {
        const { service, granted } = serviceFor(mission({
            events: { wp_1: { items: [{ itemId: 'farmer_outfit', quantity: 2 }] } },
        }));
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;
        service.advance(instance.instanceId);
        expect(granted).toEqual([{ itemId: 'farmer_outfit', quantity: 2 }]);
    });

    it('applies a dialogue choice effect to cargo, gold and items', () => {
        const { service, gold, granted } = serviceFor(mission());
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;
        const applied = service.applyDialogueEffects(instance.instanceId, {
            gold: -10,
            cargo: { integrity: -20 },
            items: [{ itemId: 'farmer_outfit', quantity: 1 }],
        });
        expect(applied).toBe(true);
        expect(gold()).toBe(70);
        expect(instance.cargo.integrity).toBe(80);
        expect(granted).toEqual([{ itemId: 'farmer_outfit', quantity: 1 }]);
    });

    it('cancel returns the instance to finished and frees the mission', () => {
        const { service } = serviceFor(mission());
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;
        expect(service.cancel(instance.instanceId, 'fled')).toBe(true);
        expect(service.instance(instance.instanceId)?.outcome).toBe('fled');
        expect(service.headAt('camp')).toBeUndefined();
        expect(service.accept('run').ok).toBe(true);
    });

    it('delivers failed cargo without a payout', () => {
        const { service } = serviceFor(mission());
        service.accept('run');
        const instance = service.enterHeadAt('camp')!;
        instance.cargo = applyCargoDelta(instance.cargo, { integrity: -60 });
        service.advance(instance.instanceId);

        const delivered = service.deliver(instance.instanceId);
        expect(delivered.ok).toBe(true);
        if (!delivered.ok) return;
        expect(delivered.delivery.grade).toBe('failed');
        expect(delivered.delivery.rewardGold).toBe(0);
        expect(delivered.instance.outcome).toBe('failed');
    });
});

describe('transport mission persistence', () => {
    it('enters an accepted mission at the current place without a day cost', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        const day = session.calendar.totalDays();

        const run = session.enterTransportMissionHere();
        expect(run?.status).toBe('running');
        expect(session.calendar.totalDays()).toBe(day);
        expect(session.travel('farm').ok).toBe(false);
    });

    it('binds the active team to the run and restores world vitals at the end', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        const player = session.team.getAll()[0];
        player.stats.hp = 40;
        session.acceptTransportMission('camp_north_supplies');
        const run = session.enterTransportMissionHere()!;

        const party = session.activeTransportPartyMembers();
        expect(party.length).toBe(session.team.getAll().length + 2);
        expect(party.filter((member) => member.owner === 'missionNpc')).toHaveLength(1);
        expect(party.filter((member) => member.owner === 'escort')).toHaveLength(1);
        const npc = party.find((member) => member.owner === 'missionNpc');
        expect(npc?.character.jobId).toBe('soldier');
        expect(npc?.character.experience.level).toBe(2);
        expect(player.stats.hp).toBe(player.stats.totalHp);

        session.advanceTransportMission(run.instanceId);
        session.deliverTransportMission(run.instanceId);
        expect(player.stats.hp).toBe(40);
        expect(session.activeTransportPartyMembers()).toHaveLength(0);
    });

    it('heals the living party at each waypoint', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        const player = session.team.getAll()[0];
        session.acceptTransportMission('camp_north_supplies');
        const run = session.enterTransportMissionHere()!;
        player.stats.hp = 50;

        session.advanceTransportMission(run.instanceId);
        expect(player.stats.hp).toBe(50 + Math.ceil(player.stats.totalHp * 0.1));
    });

    it('a mission wipe settles the run and returns the player to the origin', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        session.enterTransportMissionHere();
        for (const member of session.activeTransportPartyMembers()) member.character.stats.hp = 0;

        const result = session.settleTransportBattle('lost');
        expect(result?.wiped).toBe(true);
        expect(session.activeTransportRun()).toBeUndefined();
        expect(session.currentPlaceId).toBe('camp');
        expect(session.activeTransportPartyMembers()).toHaveLength(0);
    });

    it('blocks saving while a run is active', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        expect(session.canSave()).toBe(true);
        const run = session.enterTransportMissionHere()!;
        expect(session.canSave()).toBe(false);
        session.cancelTransportMission(run.instanceId, 'fled');
        expect(session.canSave()).toBe(true);
    });

    it('pays the delivery reward once at the end', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_supplies');
        const run = session.enterTransportMissionHere()!;
        const outfitBefore = session.team.inventory.getItemSlotByItemId('farmer_outfit')?.totalQuantity ?? 0;
        session.advanceTransportMission(run.instanceId);

        const delivered = session.deliverTransportMission(run.instanceId);
        expect(delivered.ok).toBe(true);
        expect(session.team.gold).toBe(200);
        expect(session.deliverTransportMission(run.instanceId).ok).toBe(false);
        expect(session.team.gold).toBe(200);
        expect(delivered.loot).toEqual([{ name: 'Farmer Outfit', quantity: 1 }]);
        expect(session.team.inventory.getItemSlotByItemId('farmer_outfit')?.totalQuantity).toBe(outfitBefore + 1);
    });

    it('runs an authored battle waypoint through mission settlement', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        session.acceptTransportMission('camp_north_escort');
        const run = session.enterTransportMissionHere()!;

        const advanced = session.advanceTransportMission(run.instanceId);
        expect(advanced.ok && advanced.event).toEqual({ kind: 'battle', id: 'camp_ambush' });
        expect(run.cursor).toBe(0);

        const settlement = session.settleTransportBattle('won');
        expect(settlement?.wiped).toBe(false);
        expect(run.cursor).toBe(1);
        expect(run.pendingBattleId).toBeUndefined();
        expect(session.team.gold).toBe(80);

        const dialogue = session.advanceTransportMission(run.instanceId);
        expect(dialogue.ok && dialogue.event).toEqual({ kind: 'dialogue', id: 'camp_ambush' });
        session.resolveTransportEvent(run.instanceId);
        expect(run.cursor).toBe(2);

        expect(session.deliverTransportMission(run.instanceId).ok).toBe(true);
        expect(session.team.gold).toBe(200);
    });

    it('uses only the selected players for the temporary party', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        const first = session.team.getAll()[0];
        session.acceptTransportMission('camp_north_escort');
        session.enterTransportMissionHere([first.id]);

        const players = session.activeTransportPartyMembers()
            .filter((member) => member.owner === 'player');
        expect(players).toHaveLength(1);
        expect(players[0].character.id).toBe(first.id);
    });

    it('reserves the selected players until the run ends', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        const first = session.team.getAll()[0];
        const second = session.roster.all().find((character) => character.id !== first.id)!;
        session.acceptTransportMission('camp_north_escort');
        const run = session.enterTransportMissionHere([first.id])!;

        expect(session.isOnMission(first.id)).toBe(true);
        expect(session.changeJob(first.id, 'archer').ok).toBe(false);
        const swap = session.setActiveParty([first.id, second.id]);
        expect(swap.ok && swap.value?.applied).not.toContain(first.id);

        session.cancelTransportMission(run.instanceId, 'fled');
        expect(session.isOnMission(first.id)).toBe(false);
    });

    it('round-trips an accepted mission through the session save', () => {
        const session = new WorldSession({ random: () => 0.5 });
        session.team.gold = 100;
        expect(session.acceptTransportMission('camp_north_supplies').ok).toBe(true);

        const restored = WorldSession.fromSave(session.exportSave());
        const instance = restored.transportMissionInstance('camp_north_supplies');
        expect(instance?.status).toBe('accepted');
        expect(instance?.cargo.quantity).toBe(10);
        expect(restored.team.gold).toBe(80);
    });
});

describe('dialogue conditions', () => {
    it('exposes the session story-condition evaluation for dialogue choices', () => {
        const session = new WorldSession({ random: () => 0.5 });
        expect(session.conditionHolds({ day: { over: -1 } })).toBe(true);
        expect(session.conditionHolds({ day: { over: 9999 } })).toBe(false);
    });
});
