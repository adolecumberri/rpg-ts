import type { Character } from '../../../../src';
import { grantCrewJobXp } from '../../jobs/progression';
import { MISSION_TYPE } from '../../xp/xpConfig';
import type { MissionType } from '../../xp/xpConfig';
import type { MissionParty } from './party';

// ---------------------------------------------------------------------------
// Mission battle policy. This intentionally never touches the world team,
// encounter tracker, loot, faints or the world post-battle rest. It only
// resolves the temporary party's own casualties.
// ---------------------------------------------------------------------------

export type MissionBattleOutcome = 'won' | 'lost' | 'fled';

export type MissionBattleSettlement = {
    wiped: boolean;
    fled: boolean;
    escortLost: boolean;
    revivedPlayers: number;
};

export function settleMissionBattle(
    party: MissionParty,
    outcome: MissionBattleOutcome,
): MissionBattleSettlement {
    if (outcome === 'fled') {
        return { wiped: false, fled: true, escortLost: false, revivedPlayers: 0 };
    }

    // A wipe is decided before the post-battle revive, or a full party
    // wipe could never fail the mission.
    if (party.allDown()) {
        return { wiped: true, fled: false, escortLost: false, revivedPlayers: 0 };
    }

    const escortLost = party.all().some(
        (member) => member.owner === 'escort' && member.character.stats.hp <= 0,
    );
    if (escortLost) {
        return { wiped: false, fled: false, escortLost: true, revivedPlayers: 0 };
    }

    let revivedPlayers = 0;
    for (const member of party.all()) {
        if (member.owner !== 'player') continue;
        if (member.character.stats.hp <= 0) revivedPlayers += 1;
    }
    party.revivePlayers();
    return { wiped: false, fled: false, escortLost: false, revivedPlayers };
}

/** Global crew Job XP for every owned character, resolved from MISSION_JOB_XP. */
export function grantGuildJobXp(
    characters: Iterable<Character>,
    missionType: MissionType = MISSION_TYPE.TRANSPORT,
    sentCount = 1,
): string[] {
    return grantCrewJobXp(characters, missionType, sentCount);
}
