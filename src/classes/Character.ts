import { uniqueId } from '../helpers/common.helpers';
import { Statistics, Stats } from '../classes/Stats';
import { Inventory } from './Inventory';
import { Experience } from './Experience';
import { EventEmitter } from './EventEmitter';
import { StatusManager } from './StatusManager';
import { EquipmentManager } from './items/EquipmentManager';
import { TeamPosition } from '../constants/team.constants';
import { EMPTY_VITALS } from './Combat/Vitals';
import type { CombatVitals } from './Combat/Vitals';

export type CharacterAiProfile = {
    id: string;
    role: 'brute' | 'hexer' | 'guardian' | string;
    // Ordered behaviors (see core/combat/behaviors).
    behaviors?: string[];
    // Tag -> weight. Higher means the character prefers those actions.
    weights: Record<string, number>;
};

type CharacterConstructor = {
    id?: string;
    name?: string;
    stats?: Stats;
    inventory?: Inventory;
    experience?: Experience;
    eventEmitter?: EventEmitter<any>;
    statusManager?: StatusManager;
    equipment?: EquipmentManager;
    // Formation row inside its team: front (taunt ×3), center (×2) or
    // back (×1). Defaults to front, so untouched teams keep behaving
    // exactly like before (everyone in the same row cancels out).
    position?: TeamPosition;
};

export class Character {
    id: string;
    name: string;
    // Runtime-only role for travel missions: never serialized.
    missionRole?: 'player' | 'missionNpc' | 'escort';
    // Authored combat personality (never serialized).
    ai?: CharacterAiProfile;
    stats: Stats;
    equipment: EquipmentManager;
    inventory: Inventory;
    experience: Experience;
    eventEmitter: EventEmitter<any>;
    statusManager: StatusManager;
    // Battle-scoped barrier; never persisted and cleared on battle reset.
    vitals: CombatVitals;
    // Formation row inside the team: multiplies the taunt weight used
    // when enemies pick random targets.
    position: TeamPosition;

    constructor(params: Partial<CharacterConstructor> = {}) {
        this.id = params.id || uniqueId();
        this.name = params.name || this.id;
        this.stats = params.stats || new Stats();
        this.experience = params.experience || new Experience();
        this.eventEmitter = params.eventEmitter || new EventEmitter();
        this.equipment = params.equipment ?? new EquipmentManager();
        this.inventory = params.inventory ?? new Inventory(this);
        // ensure externally provided inventories are bound to this character
        this.inventory.setOwner(this);

        this.statusManager = params.statusManager || new StatusManager(this);
        this.vitals = { ...EMPTY_VITALS };
        this.position = params.position ?? 'front';
    }

    getStat(stat: keyof Statistics): number {
        return this.stats.calculateStatValue(stat);
    }
}

