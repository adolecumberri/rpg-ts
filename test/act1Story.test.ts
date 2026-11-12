import { WorldSession } from '../worldTest/core/session';
import { CHATS } from '../worldTest/core/config/chats';
import { FLAGS } from '../worldTest/core/constants/storyFlags';
import { FIGHTS } from '../worldTest/core/config/fights';
import { equippedItemsOf } from '../worldTest/core/equipment/loadout';

// ---------------------------------------------------------------------------
// Act 1 as data: the opening (captain's welcome + branch choice), the
// sparring trail (three single matches, then the captain — win flags,
// map unlock) and the caza menor (boar packs, the squad vote and the
// spectral boar).
// ---------------------------------------------------------------------------

function freshSession(): WorldSession {
    return new WorldSession({ random: () => 0.5 });
}

function pickBranch(session: WorldSession, index: number): void {
    const choice = CHATS.act1_intro.lines[CHATS.act1_intro.lines.length - 1].choices![index];
    for (const effect of choice.effects) {
        session.applyStoryEffect(effect);
    }
}

describe('the act 1 opening', () => {
    it('the captain welcomes the recruit and the branch choice waits', () => {
        const session = freshSession();
        expect(session.messages.hasPending()).toBe(false);

        session.beginStory();
        expect(session.messages.remaining()).toBe(3);

        // The last line carries the three branch options.
        const intro = CHATS.act1_intro.lines;
        expect(intro[intro.length - 1].choices?.map((choice) => choice.label)).toEqual([
            'Soldier',
            'Archer',
            'Mage',
        ]);
    });

    it('choosing the archer branch re-jobs the player and leaves the flags', () => {
        const session = freshSession();
        session.beginStory();

        pickBranch(session, 1); // Archer

        const player = session.team.getCharacter('player')!;
        expect(player.jobId).toBe('archer');
        expect(session.hasFlag(FLAGS.BRANCH_CHOSEN)).toBe(true);
        expect(session.hasFlag(FLAGS.BRANCH_ARCHER)).toBe(true);
        // The sword went back to the inventory: an archer cannot wield
        // it — and the branch handed over the bow (the first loadout
        // hole now holds the archer's weapon).
        expect(player.loadout?.holes?.[0]?.id).toBe('bow');
        expect(equippedItemsOf(player).map((item) => item.id)).toContain('bow');
    });

    it('the branch hands each recruit their class weapon', () => {
        const soldier = freshSession();
        soldier.beginStory();
        pickBranch(soldier, 0);
        expect(equippedItemsOf(soldier.team.getCharacter('player')!).map((item) => item.id)).toContain('sword');

        const archer = freshSession();
        archer.beginStory();
        pickBranch(archer, 1);
        expect(equippedItemsOf(archer.team.getCharacter('player')!).map((item) => item.id)).toContain('bow');

        const mage = freshSession();
        mage.beginStory();
        pickBranch(mage, 2);
        expect(equippedItemsOf(mage.team.getCharacter('player')!).map((item) => item.id)).toContain('staff');
    });
});

describe('the sparring trail', () => {
    // The current trail: the opening squad spar, then the captain.
    const OPENING = { missionId: 'sparring', fightId: 'sparring_squad' };
    const CAPTAIN = { missionId: 'spar_with_captain', fightId: 'sparring_captain' };

    function winMission(session: WorldSession, match: { missionId: string; fightId: string }): void {
        expect(session.startMission(match.missionId)).toBe(true);
        expect(session.missionBattleReady(match.missionId, 'camp')).toBe(true);
        expect(session.startMissionBattle(match.missionId)).toBe(true);
        expect(session.pendingBattle()?.fightId).toBe(match.fightId);
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: match.fightId, missionId: match.missionId, placeId: 'camp' });
    }

    it('is only offered once the branch is chosen', () => {
        const session = freshSession();
        expect(session.missions.newMissions('camp').map((mission) => mission.id)).not.toContain('sparring');
        expect(session.startMission('sparring')).toBe(false);

        session.beginStory();
        pickBranch(session, 2); // Mage
        const offered = session.missions.newMissions('camp').map((mission) => mission.id);
        expect(offered).toContain('sparring');
        // The captain only appears once the opening spar is done.
        expect(offered).not.toContain('spar_with_captain');
        expect(session.startMission('sparring')).toBe(true);
    });

    it('offers the waiting fight as a place option', () => {
        const session = freshSession();
        session.beginStory();
        pickBranch(session, 0); // Soldier

        expect(session.battleReadyMissionsAt('camp')).toEqual([]);
        expect(session.startMission('sparring')).toBe(true);
        expect(session.battleReadyMissionsAt('camp')).toEqual([
            { missionId: 'sparring', title: 'Sparring' },
        ]);
        expect(session.battleReadyMissionsAt('farm')).toEqual([]);
    });

    it('a loss still completes the opening spar', () => {
        const session = freshSession();
        session.beginStory();
        pickBranch(session, 0); // Soldier

        expect(session.startMission('sparring')).toBe(true);
        expect(session.missionBattleReady('sparring', 'camp')).toBe(true);
        expect(session.missionBattleReady('sparring', 'farm')).toBe(false);
        session.startMissionBattle('sparring');
        expect(session.pendingBattle()?.fightId).toBe('sparring_squad');
        session.consumePendingBattle();
        session.finishCombat('lost', { fightId: 'sparring_squad', missionId: 'sparring', placeId: 'camp' });

        expect(session.missions.isCompleted('sparring')).toBe(true);
        expect(session.pendingBattle()).toBeNull();
        // The captain is already offered on the board.
        expect(session.missions.newMissions('camp').map((mission) => mission.id)).toContain('spar_with_captain');
    });

    it('a win leaves the three class flags and unlocks the captain', () => {
        const session = freshSession();
        session.beginStory();
        pickBranch(session, 0); // Soldier

        winMission(session, OPENING);

        expect(session.hasFlag(FLAGS.TRAINING_WON_SOLDIER)).toBe(true);
        expect(session.hasFlag(FLAGS.TRAINING_WON_ARCHER)).toBe(true);
        expect(session.hasFlag(FLAGS.TRAINING_WON_MAGE)).toBe(true);
        expect(session.missions.isCompleted('sparring')).toBe(true);
        expect(session.missions.newMissions('camp').map((mission) => mission.id)).toContain('spar_with_captain');
    });

    it("the captain's reward opens the map and the east field", () => {
        const session = freshSession();
        session.beginStory();
        pickBranch(session, 0); // Soldier
        winMission(session, OPENING);
        winMission(session, CAPTAIN);

        expect(session.hasFlag(FLAGS.TRAINING_WON_CAPTAIN)).toBe(true);
        expect(session.missions.isCompleted('spar_with_captain')).toBe(true);
        expect(session.hasFlag(FLAGS.TRAINING_COMPLETED)).toBe(true);
        expect(session.hasFlag(FLAGS.MAP_UNLOCKED)).toBe(true);
        expect(session.hasFlag(FLAGS.EAST_FIELD_UNLOCKED)).toBe(true);
        expect(session.travel('east_field').ok).toBe(true);
    });
});

describe('caza menor', () => {
    function trainedSession(): WorldSession {
        const session = freshSession();
        session.beginStory();
        pickBranch(session, 0); // Soldier
        const sparring = [
            { missionId: 'sparring', fightId: 'sparring_squad' },
            { missionId: 'spar_with_captain', fightId: 'sparring_captain' },
        ];
        for (const match of sparring) {
            session.startMission(match.missionId);
            session.startMissionBattle(match.missionId);
            session.consumePendingBattle();
            session.finishCombat('won', { fightId: match.fightId, missionId: match.missionId, placeId: 'camp' });
        }
        return session;
    }

    it('requires the captain mission and its arrival starts the first boar pack', () => {
        const session = freshSession();
        expect(session.missions.newMissions('camp').map((mission) => mission.id)).not.toContain('caza_menor');

        const trained = trainedSession();
        expect(trained.startMission('caza_menor')).toBe(true);
        expect(trained.missionIsActive('caza_menor')).toBe(true);

        // The travel step leads to the east field; arriving queues the
        // first pack (the arrival event) with its chat.
        const arrival = trained.travel('east_field');
        expect(arrival.ok).toBe(true);
        expect(arrival.arrival).toBe(true);
        expect(trained.pendingBattle()?.fightId).toBe('boar_trio');
        expect(trained.messages.hasPending()).toBe(true);
    });

    it('chains the packs and opens the squad vote', () => {
        const session = trainedSession();
        session.startMission('caza_menor');
        session.travel('east_field');
        session.consumePendingBattle();
        session.messages.clear();

        session.finishCombat('won', { fightId: 'boar_trio', missionId: 'caza_menor', placeId: 'east_field' });
        expect(session.pendingBattle()?.fightId).toBe('boar_four');
        session.consumePendingBattle();

        session.finishCombat('won', { fightId: 'boar_four', missionId: 'caza_menor', placeId: 'east_field' });
        // The vote: five lines, the last one carrying the two options.
        expect(session.messages.remaining()).toBe(5);
        while (session.messages.peek() && !session.messages.peek()?.choices) {
            session.messages.next();
        }
        const vote = session.messages.peek();
        expect(vote?.choices?.map((choice) => choice.label)).toEqual([
            '⚔️ Fight the spectral boar',
            '🏃 Leave the field',
        ]);
    });

    it('voting to leave completes the mission without a fight', () => {
        const session = trainedSession();
        session.startMission('caza_menor');
        session.travel('east_field');
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_trio', missionId: 'caza_menor', placeId: 'east_field' });
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_four', missionId: 'caza_menor', placeId: 'east_field' });
        session.messages.clear();

        session.applyStoryEffect({ kind: 'skipBattle', missionId: 'caza_menor' });

        expect(session.missions.isCompleted('caza_menor')).toBe(true);
        expect(session.hasFlag(FLAGS.CAZA_COMPLETED)).toBe(true);
        expect(session.pendingBattle()).toBeNull();
    });

    it('voting to fight queues the doomed battle; fleeing it wins and leaves the corpses in the east field', () => {
        const session = trainedSession();
        session.startMission('caza_menor');
        session.travel('east_field');
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_trio', missionId: 'caza_menor', placeId: 'east_field' });
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_four', missionId: 'caza_menor', placeId: 'east_field' });
        session.messages.clear();

        session.applyStoryEffect({
            kind: 'startFight',
            fightId: 'spectral_boar',
            placeId: 'east_field',
            missionId: 'caza_menor',
        });
        expect(session.pendingBattle()?.fightId).toBe('spectral_boar');
        session.consumePendingBattle();

        // A recruit falls to the ghost; the squad flees.
        const fallen = session.roster.character('soldier_0')!;
        fallen.stats.hp = 0;
        fallen.stats.isAlive = 0;
        session.finishCombat('fled', {
            fightId: 'spectral_boar',
            missionId: 'caza_menor',
            placeId: 'east_field',
            participants: [session.team.getCharacter('player')!, fallen],
        });

        expect(session.missions.isCompleted('caza_menor')).toBe(true);
        expect(session.hasFlag(FLAGS.CAZA_COMPLETED)).toBe(true);
        // The corpse stays behind in the east field.
        expect(session.corpsesAt('east_field').map((entry) => entry.character.id)).toContain('soldier_0');
    });

    it('losing the spectral boar fails the mission (it is not winnable)', () => {
        const session = trainedSession();
        session.startMission('caza_menor');
        session.travel('east_field');
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_trio', missionId: 'caza_menor', placeId: 'east_field' });
        session.consumePendingBattle();
        session.finishCombat('won', { fightId: 'boar_four', missionId: 'caza_menor', placeId: 'east_field' });
        session.messages.clear();
        session.applyStoryEffect({
            kind: 'startFight',
            fightId: 'spectral_boar',
            placeId: 'east_field',
            missionId: 'caza_menor',
        });
        session.consumePendingBattle();

        expect(FIGHTS.spectral_boar.onLose).toBeDefined();
        const result = session.finishCombat('lost', {
            fightId: 'spectral_boar',
            missionId: 'caza_menor',
            placeId: 'east_field',
        });

        expect(result.message).toContain('Mission failed');
        expect(session.missionIsActive('caza_menor')).toBe(false);
        expect(session.missions.isCompleted('caza_menor')).toBe(false);
        // The failed hunt returns to the board (re-acceptable).
        expect(session.missions.newMissions('camp').map((mission) => mission.id)).toContain('caza_menor');
    });
});
