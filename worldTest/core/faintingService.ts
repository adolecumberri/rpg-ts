import { PLACE_IDS } from './constants/placeIds';
import type { Character, Team } from '../../src';
import { Item } from '../../src';
import type { Roster } from './roster';
import type { FaintRegistry } from './fainting';
import { applyCarryStatus, clearCarryStatus } from './fainting';
import type { GameCalendar } from './calendar';
import { canAddItem } from './inventory';
import { equippedItemsOf } from './equipment/loadout';
import type { Result } from './types';

// ---------------------------------------------------------------------------
// Fainting lifecycle: who lies where, who carries whom, the fountain and
// the weekly deaths. All of it used to live on WorldSession; keeping it
// here makes the corpse rules testable and the session smaller.
// ---------------------------------------------------------------------------

export type FaintingDeps = {
    team: () => Team;
    roster: () => Roster;
    faints: () => FaintRegistry;
    calendar: () => GameCalendar;
    currentPlaceId: () => string;
    resolveCharacter: (id: string) => Character | undefined;
    /** Drops a dead character's world presence (npc lists). */
    removeWorldCharacter: (id: string) => void;
};

export class FaintingService {
    constructor(private readonly deps: FaintingDeps) {}

    private get team(): Team {
        return this.deps.team();
    }

    private get roster(): Roster {
        return this.deps.roster();
    }

    private get faints(): FaintRegistry {
        return this.deps.faints();
    }

    private get calendar(): GameCalendar {
        return this.deps.calendar();
    }

    private get currentPlaceId(): string {
        return this.deps.currentPlaceId();
    }

    /** Whether the character lies fainted somewhere (waiting for help). */
    isFainted(characterId: string): boolean {
        return this.faints.has(characterId);
    }

    /** Corpses lying at a place (carried ones travel with the party). */
    corpsesAt(placeId: string): { character: Character; daysLeft: number }[] {
        this.expire();
        return this.faints
            .at(placeId)
            .map((entry) => this.roster.character(entry.characterId))
            .filter((character): character is Character => Boolean(character))
            .map((character) => ({
                character,
                daysLeft: this.faints.daysLeft(character.id, this.calendar.totalDays()),
            }));
    }

    /**
     * A party member picks up a corpse lying at the current place. Each
     * character carries at most one, with the persistent penalties.
     */
    pickUpCorpse(characterId: string, carrierId: string): Result {
        this.expire();
        const entry = this.faints.get(characterId);
        if (!entry || entry.carriedBy || entry.placeId !== this.currentPlaceId) {
            return { ok: false, message: 'That corpse is not here.' };
        }
        const carrier = this.deps.resolveCharacter(carrierId);
        const fallen = this.roster.character(characterId);
        if (!carrier || !fallen) {
            return { ok: false, message: 'Unknown character.' };
        }
        if (carrier.id === characterId) {
            return { ok: false, message: 'A character cannot carry themselves.' };
        }
        if (carrier.stats.hp <= 0) {
            return { ok: false, message: `${carrier.name} is in no shape to carry anyone.` };
        }
        if (this.faints.carriedBy(carrierId)) {
            return { ok: false, message: `${carrier.name} already carries a corpse.` };
        }

        this.faints.carry(characterId, carrierId);
        applyCarryStatus(carrier);
        return { ok: true, message: `${carrier.name} picked up ${fallen.name}.` };
    }

    /**
     * The fainted characters the camp fountain can revive right now:
     * corpses lying at the camp plus the ones hauled in by the party.
     */
    fountainCandidates(): { character: Character; daysLeft: number }[] {
        this.expire();
        const candidates: Character[] = [];
        const seen = new Set<string>();

        if (this.currentPlaceId === PLACE_IDS.CAMP) {
            for (const member of this.team.getAll()) {
                const carried = this.faints.carriedBy(member.id);
                if (!carried) continue;
                const fallen = this.roster.character(carried.characterId);
                if (fallen && !seen.has(fallen.id)) {
                    seen.add(fallen.id);
                    candidates.push(fallen);
                }
            }
        }
        for (const entry of this.faints.at(PLACE_IDS.CAMP)) {
            const fallen = this.roster.character(entry.characterId);
            if (fallen && !seen.has(fallen.id)) {
                seen.add(fallen.id);
                candidates.push(fallen);
            }
        }

        return candidates.map((character) => ({
            character,
            daysLeft: this.faints.daysLeft(character.id, this.calendar.totalDays()),
        }));
    }

    /**
     * The fountain revives a fainted character whose corpse is at the
     * camp (hauled in by a party member or left there): full hp, back
     * in the roster, and the carrier drops the burden.
     */
    reviveAtFountain(characterId: string): Result {
        this.expire();
        const entry = this.faints.get(characterId);
        if (!entry) {
            return { ok: false, message: 'Nobody by that name lies here.' };
        }
        const carriedIn = entry.carriedBy && this.currentPlaceId === PLACE_IDS.CAMP;
        const lyingHere = !entry.carriedBy && entry.placeId === PLACE_IDS.CAMP;
        if (!carriedIn && !lyingHere) {
            return { ok: false, message: 'The corpse is not at the fountain.' };
        }
        const fallen = this.roster.character(characterId);
        if (!fallen) {
            return { ok: false, message: 'Unknown character.' };
        }

        fallen.stats.hp = fallen.stats.totalHp;
        fallen.stats.isAlive = 1;
        if (entry.carriedBy) {
            const carrier = this.deps.resolveCharacter(entry.carriedBy);
            if (carrier) clearCarryStatus(carrier);
        }
        this.faints.revive(characterId);
        return { ok: true, message: `${fallen.name} is back on their feet!` };
    }

    /**
     * The week ran out for some corpses: their owners die for good —
     * their equipment returns to the shared inventory, their camp
     * presence disappears and any carrier drops the burden. Returns one
     * news line per death.
     */
    expire(): string[] {
        const carriedBefore = new Map(
            this.faints.all().map((entry) => [entry.characterId, entry.carriedBy]),
        );
        const expired = this.faints.expire(this.calendar.totalDays());
        const news: string[] = [];
        for (const id of expired) {
            const character = this.roster.character(id);
            const name = character?.name ?? id;
            if (character) {
                for (const item of equippedItemsOf(character)) {
                    if (this.team.inventory.getItemSlotByItemId(item.id)) {
                        this.team.inventory.returnAvailable(item.id, 1);
                    } else if (canAddItem(this.team, item)) {
                        this.team.inventory.addItem(new Item(item.definition), 1);
                    }
                }
                this.roster.remove(id);
                this.roster.rebuildTeam(this.team);
                this.deps.removeWorldCharacter(id);
            }
            const carrierId = carriedBefore.get(id);
            if (carrierId) {
                const carrier = this.deps.resolveCharacter(carrierId);
                if (carrier) clearCarryStatus(carrier);
            }
            news.push(`${name} was left behind too long and died.`);
        }
        return news;
    }

    /**
     * After a battle, the teammates that fell stay behind as corpses at
     * the battle place (the player always drags themselves back). They
     * leave the active party until someone carries them to a fountain.
     * Returns the names of the fallen.
     */
    faintFallen(placeId: string, battleCrew: Character[]): string[] {
        const fallen: Character[] = [];
        const seen = new Set<string>();
        for (const character of battleCrew) {
            if (seen.has(character.id)) continue;
            seen.add(character.id);
            if (character.id === 'player') continue;
            if (character.stats.hp > 0) continue;
            fallen.push(character);
        }
        for (const character of fallen) {
            // A fallen carrier drops the corpse they hauled: it stays
            // with them at the battle place.
            const carried = this.faints.carriedBy(character.id);
            if (carried) {
                this.faints.drop(carried.characterId, placeId);
                clearCarryStatus(character);
            }
            this.faints.faint(character.id, placeId, this.calendar.totalDays());
            this.roster.deactivate(character.id);
        }
        if (fallen.length > 0) {
            this.roster.rebuildTeam(this.team);
        }
        return fallen.map((character) => character.name);
    }
}
