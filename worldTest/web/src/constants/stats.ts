import type { TeamPosition } from '@rpg';
import type { IconId } from '../ui/icons/Icon';
import { COMBAT_DAMAGE_COLOR_VAR } from './combat';

export type StatKey =
    | 'attack'
    | 'defence'
    | 'magicDefence'
    | 'speed'
    | 'magic'
    | 'critChance'
    | 'critMultiplier';

export type DisplayStatKey = StatKey | 'hp' | 'totalHp' | 'mana';

export type StatMeta<K extends DisplayStatKey = DisplayStatKey> = {
    key: K;
    icon: IconId;
    label: string;
    shortLabel: string;
    colorVar: string;
    tag: string;
    suffix?: string;
    prefix?: string;
};

/**
 * Single source of truth for every stat's icon, label, short code, LoL-inspired
 * CSS color variable, and RichText `[tag]` name.
 */
export const STAT_META: { [K in DisplayStatKey]: StatMeta<K> } = {
    hp: {
        key: 'hp',
        icon: 'default',
        label: 'HP',
        shortLabel: 'HP',
        colorVar: 'var(--stat-hp)',
        tag: 'hp',
    },
    totalHp: {
        key: 'totalHp',
        icon: 'default',
        label: 'Max HP',
        shortLabel: 'HP',
        colorVar: 'var(--stat-hp)',
        tag: 'hp',
    },
    mana: {
        key: 'mana',
        icon: 'mana',
        label: 'Mana',
        shortLabel: 'MP',
        colorVar: 'var(--stat-mana)',
        tag: 'mana',
    },
    attack: {
        key: 'attack',
        icon: 'atqFisico',
        label: 'Phys Atk',
        shortLabel: 'ATK',
        colorVar: 'var(--stat-ad)',
        tag: 'physical',
    },
    defence: {
        key: 'defence',
        icon: 'defence',
        label: 'Phys Def',
        shortLabel: 'DEF',
        colorVar: 'var(--stat-armor)',
        tag: 'armor',
    },
    magic: {
        key: 'magic',
        icon: 'poderMagico',
        label: 'Magic',
        shortLabel: 'MAG',
        colorVar: 'var(--stat-ap)',
        tag: 'magical',
    },
    magicDefence: {
        key: 'magicDefence',
        icon: 'defensaMagica',
        label: 'Mag Def',
        shortLabel: 'MDF',
        colorVar: 'var(--stat-mr)',
        tag: 'mr',
    },
    speed: {
        key: 'speed',
        icon: 'speed',
        label: 'Speed',
        shortLabel: 'SPD',
        colorVar: 'var(--stat-speed)',
        tag: 'speed',
    },
    critChance: {
        key: 'critChance',
        icon: 'critChance',
        label: 'Crit',
        shortLabel: 'CRT',
        colorVar: 'var(--stat-crit)',
        tag: 'crit',
        suffix: '%',
    },
    critMultiplier: {
        key: 'critMultiplier',
        icon: 'critMultiplier',
        label: 'Crit Mult',
        shortLabel: 'CMD',
        colorVar: 'var(--stat-crit)',
        tag: 'crit',
        prefix: '×',
    },
};

export type StatEntry = StatMeta<StatKey>;

/** Canonical ordered stat ledger shared by Character, Equipment, Job compare, and Inventory views. */
export const STAT_CATALOG: readonly StatEntry[] = [
    STAT_META.attack,
    STAT_META.defence,
    STAT_META.magic,
    STAT_META.magicDefence,
    STAT_META.speed,
    STAT_META.critChance,
    STAT_META.critMultiplier,
];

export type TeamDossierStatKey = 'attack' | 'magic' | 'defence' | 'magicDefence' | 'speed';

/** Compact 5-stat strip shown on the /team unit dossier plaque. */
export const TEAM_DOSSIER_STATS: readonly StatMeta<TeamDossierStatKey>[] = [
    STAT_META.attack,
    STAT_META.magic,
    STAT_META.defence,
    STAT_META.magicDefence,
    STAT_META.speed,
];

export type JobCompareStatEntry = StatMeta<StatKey | 'hp' | 'totalHp'>;

export const JOB_COMPARE_STATS: readonly JobCompareStatEntry[] = [
    STAT_META.hp,
    STAT_META.totalHp,
    ...STAT_CATALOG,
];

/**
 * Unified tag -> CSS color variable lookup used by RichText `[tag]` markup and
 * SkillScalingList rank highlights. Built from the combat damage colors and
 * STAT_META so every surface shares one palette.
 */
export const RICH_TAG_COLOR: Readonly<Record<string, string>> = {
    ...COMBAT_DAMAGE_COLOR_VAR,
    // Stat & damage aliases
    ad: STAT_META.attack.colorVar,
    physical: STAT_META.attack.colorVar,
    ap: STAT_META.magic.colorVar,
    magical: STAT_META.magic.colorVar,
    arcane: STAT_META.magic.colorVar,
    armor: STAT_META.defence.colorVar,
    def: STAT_META.defence.colorVar,
    mr: STAT_META.magicDefence.colorVar,
    mdef: STAT_META.magicDefence.colorVar,
    hp: STAT_META.hp.colorVar,
    mana: STAT_META.mana.colorVar,
    crit: STAT_META.critChance.colorVar,
    speed: STAT_META.speed.colorVar,
    spd: STAT_META.speed.colorVar,
    accuracy: 'var(--def-accuracy)',
    evasion: 'var(--def-evasion)',
    gold: 'var(--def-gold)',
    impact: 'var(--def-impact)',
};

export function richTagColorOf(tag?: string): string | undefined {
    return tag ? RICH_TAG_COLOR[tag] : undefined;
}

export const FORMATION_ROWS: readonly { id: TeamPosition; label: string; taunt: string }[] = [
    { id: 'front', label: 'Front', taunt: '×3' },
    { id: 'center', label: 'Center', taunt: '×2' },
    { id: 'back', label: 'Back', taunt: '×1' },
];
