import type { TeamPosition } from '@rpg';
import type { IconId } from '../ui/icons/Icon';

export type StatKey =
    | 'attack'
    | 'defence'
    | 'magicDefence'
    | 'speed'
    | 'magic'
    | 'critChance'
    | 'critMultiplier';

export type StatEntry = {
    key: StatKey;
    icon: IconId;
    label: string;
    suffix?: string;
    prefix?: string;
};

/** Canonical ordered stat ledger shared by Character, Equipment, Job compare, and Inventory views. */
export const STAT_CATALOG: readonly StatEntry[] = [
    { key: 'attack', icon: 'atqFisico', label: 'Phys Atk' },
    { key: 'defence', icon: 'defence', label: 'Phys Def' },
    { key: 'magic', icon: 'poderMagico', label: 'Magic' },
    { key: 'magicDefence', icon: 'defensaMagica', label: 'Mag Def' },
    { key: 'speed', icon: 'speed', label: 'Speed' },
    { key: 'critChance', icon: 'critChance', label: 'Crit', suffix: '%' },
    { key: 'critMultiplier', icon: 'critMultiplier', label: 'Crit Mult', prefix: '×' },
];

export type JobCompareStatEntry = {
    key: StatKey | 'hp' | 'totalHp';
    label: string;
    icon: IconId;
    prefix?: string;
    suffix?: string;
};

export const JOB_COMPARE_STATS: readonly JobCompareStatEntry[] = [
    { key: 'hp', label: 'HP', icon: 'default' },
    { key: 'totalHp', label: 'Max HP', icon: 'default' },
    ...STAT_CATALOG,
];

export const FORMATION_ROWS: readonly { id: TeamPosition; label: string; taunt: string }[] = [
    { id: 'front', label: 'Front', taunt: '×3' },
    { id: 'center', label: 'Center', taunt: '×2' },
    { id: 'back', label: 'Back', taunt: '×1' },
];
