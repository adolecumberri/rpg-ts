import { Character } from './Character';
import { Inventory } from './Inventory';
import { TeamPosition } from '../constants/team.constants';


type TeamConstructor = {
    id: string;
    members: Character[];
    description?: string;
    name?: string;
    inventory?: Inventory;
}

/**
 * Represents a team of characters with position slots.
 */
class Team {
    members: Map<string, Character> = new Map();
    inventory: Inventory;

    gold: number = 0;

    constructor(params?: TeamConstructor) {
        params?.members.forEach((char) => this.addCharacter(char));

        this.inventory = params?.inventory || new Inventory();
    }

    /**
     * Adds a character to the team. Throws when the id is already used.
     */
    addCharacter(character: Character): void {
        if (this.members.has(character.id)) {
            throw new Error(`Character with id ${character.id} already exists in team.`);
        }
        this.members.set(character.id, character);
    }

    removeCharacter(id: string): void {
        if (!this.members.has(id)) {
            throw new Error(`Character with id ${id} does not exist in team.`);
        }
        this.members.delete(id);
    }

    getCharacter(id: string): Character | undefined {
        return this.members.get(id);
    }

    /**
     * Moves a member to another formation row: front (taunt ×3),
     * center (×2) or back (×1).
     */
    setPosition(id: string, position: TeamPosition): void {
        const character = this.members.get(id);
        if (!character) {
            throw new Error(`Character with id ${id} does not exist in team.`);
        }
        character.position = position;
    }

    getPosition(id: string): TeamPosition | undefined {
        return this.members.get(id)?.position;
    }

    getAll(): Character[] {
        return Array.from(this.members.values());
    }

    getRandomCharacter(): Character | undefined {
        const members = this.getAll();
        if (members.length === 0) return undefined;
        const randomIndex = Math.floor(Math.random() * members.length);
        return members[randomIndex];
    }

    count(): number {
        return this.members.size;
    }

    clear(): void {
        this.members.clear();
    }

    getAlive(): Character[] {
        return this.getAll().filter((character) => character.stats.hp > 0 && character.stats.isAlive > 0);
    }
}

export { Team };
