import {
    EFFORT_DIFFICULTY_ID,
    EFFORT_TYPE_ID,
} from '@core/effort';
import type {
    EffortDifficultyId,
    EffortStatKey,
    EffortTypeId,
} from '@core/effort';
import { JOBS_ID } from '@core';
import type { JobsId, Level } from '@core';
import type { ButtonAccent } from '../ui/buttons/Button';
import type { BarTone } from '../ui/bars/Bar';

/** Wizard steps for `/dev/effort`. */
export const EFFORT_DEV_STEP = {
    TYPE: 'type',
    LEVEL: 'level',
    TEAM: 'team',
    MISSION: 'mission',
} as const;

export type EffortDevStep = typeof EFFORT_DEV_STEP[keyof typeof EFFORT_DEV_STEP];

/** Prototype visual theme and copy per Effort mission archetype. */
export type EffortMissionTheme = {
    readonly id: EffortTypeId;
    readonly scenarioTitle: string;
    readonly scenarioPrompt: string;
    readonly actionLabel: string;
    readonly actionIcon: string;
    readonly headerIcon: string;
    readonly accent: ButtonAccent;
    readonly barTone: BarTone;
    readonly accentColorVar: string;
    readonly winText: string;
    readonly failText: string;
};

export const EFFORT_MISSION_THEMES: Readonly<Record<EffortTypeId, EffortMissionTheme>> = {
    [EFFORT_TYPE_ID.PURSUIT]: {
        id: EFFORT_TYPE_ID.PURSUIT,
        scenarioTitle: 'Perseguir al Ladrón',
        scenarioPrompt: 'El ladrón huye por las calles del asentamiento. Mantén el ritmo y dale alcance antes de que escape.',
        actionLabel: '¡Acelerar!',
        actionIcon: 'sprint',
        headerIcon: 'sprint',
        accent: 'physical',
        barTone: 'physical',
        accentColorVar: 'var(--stat-speed)',
        winText: '¡Alcanzado! El equipo corta la huida y recupera el botín.',
        failText: 'Demasiado rápido… se pierde entre los callejones.',
    },
    [EFFORT_TYPE_ID.HEAVY_LIFT]: {
        id: EFFORT_TYPE_ID.HEAVY_LIFT,
        scenarioTitle: 'Mover el Pilar Caído',
        scenarioPrompt: 'Un derrumbe bloquea el paso del camino norte. Empuja con fuerza bruta y resistencia para abrir brecha.',
        actionLabel: '¡Empujar!',
        actionIcon: 'fitness_center',
        headerIcon: 'fitness_center',
        accent: 'impact',
        barTone: 'exp',
        accentColorVar: 'var(--stat-ad)',
        winText: '¡Despejado! El pilar cede y el camino queda abierto.',
        failText: 'La carga no cede… hace falta más fuerza o refuerzos.',
    },
    [EFFORT_TYPE_ID.ARCANE_RESEARCH]: {
        id: EFFORT_TYPE_ID.ARCANE_RESEARCH,
        scenarioTitle: 'Descifrar el Sello Arcano',
        scenarioPrompt: 'Una runa antigua resiste la lectura. Canaliza poder mágico y temple arcano antes de que se cierre.',
        actionLabel: '¡Canalizar!',
        actionIcon: 'auto_fix_high',
        headerIcon: 'auto_fix_high',
        accent: 'magical',
        barTone: 'magical',
        accentColorVar: 'var(--stat-ap)',
        winText: '¡Descifrado! El sello revela su contenido sin colapsar.',
        failText: 'El flujo mágico se disipa antes de completar el patrón.',
    },
};

/** Short stat chip labels and CSS color tokens for effort weight breakdowns. */
export const EFFORT_STAT_META: Readonly<Record<EffortStatKey, {
    readonly short: string;
    readonly colorVar: string;
}>> = {
    attack: { short: 'ATK', colorVar: 'var(--stat-ad)' },
    defence: { short: 'DEF', colorVar: 'var(--stat-armor)' },
    magic: { short: 'MAG', colorVar: 'var(--stat-ap)' },
    magicDefence: { short: 'MDF', colorVar: 'var(--stat-mr)' },
    speed: { short: 'SPD', colorVar: 'var(--stat-speed)' },
    totalHp: { short: 'HP', colorVar: 'var(--stat-hp)' },
};

/** Preset mission levels available in step 2 (fits one 4-column row). */
export const EFFORT_LEVEL_PRESETS: readonly Level[] = [1, 20, 50, 100] as const;

/** Preset slot counts selectable in setup (1..4 PJ to test multi-slot handicap). */
export const EFFORT_SLOT_PRESETS: readonly number[] = [1, 2, 3, 4] as const;

/** Preset difficulty options displayed in step 1/2. */
export const EFFORT_DIFFICULTY_OPTIONS: ReadonlyArray<{
    readonly id: EffortDifficultyId;
    readonly label: string;
    readonly pctLabel: string;
}> = [
    { id: EFFORT_DIFFICULTY_ID.EASY, label: 'Fácil', pctLabel: '55%' },
    { id: EFFORT_DIFFICULTY_ID.STANDARD, label: 'Normal', pctLabel: '70%' },
    { id: EFFORT_DIFFICULTY_ID.HARD, label: 'Difícil', pctLabel: '85%' },
];

export const EFFORT_TEAM_PRESET_ID = {
    SPECIALIST: 'specialist',
    HYBRID: 'hybrid',
    CLUTCH: 'clutch',
    MISMATCHED: 'mismatched',
} as const;

export type EffortTeamPresetId = typeof EFFORT_TEAM_PRESET_ID[keyof typeof EFFORT_TEAM_PRESET_ID];

/** Static descriptor for a pre-built test squad preset in `/dev/effort`. */
export type EffortTeamPresetMeta = {
    readonly id: EffortTeamPresetId;
    readonly title: string;
    readonly summary: string;
    readonly badge: string;
    readonly accent: ButtonAccent;
};

export const EFFORT_TEAM_PRESETS: readonly EffortTeamPresetMeta[] = [
    {
        id: EFFORT_TEAM_PRESET_ID.SPECIALIST,
        title: 'Especialista Puro',
        summary: 'Job ideal al nivel de la misión con equipo acorde.',
        badge: 'Óptimo',
        accent: 'heal',
    },
    {
        id: EFFORT_TEAM_PRESET_ID.HYBRID,
        title: 'Híbrido (Multiclase)',
        summary: 'Subió mitad de niveles en otro oficio antes de cambiar.',
        badge: 'Mixto',
        accent: 'gold',
    },
    {
        id: EFFORT_TEAM_PRESET_ID.CLUTCH,
        title: 'Justo (Zona Clicker)',
        summary: 'Algo subnivelado y ligero: los clicks (+20%) deciden.',
        badge: 'Clutch',
        accent: 'impact',
    },
    {
        id: EFFORT_TEAM_PRESET_ID.MISMATCHED,
        title: 'Oficio Equivocado',
        summary: 'Stats opuestos al reto: ni con 25 clicks debería bastar.',
        badge: 'Débil',
        accent: 'danger',
    },
];

/** Job pairing per effort archetype for generating the 4 pre-built test squads. */
export const EFFORT_ARCHETYPE_JOBS: Readonly<Record<EffortTypeId, {
    readonly primary: JobsId;
    readonly alternate: JobsId;
    readonly mismatched: JobsId;
}>> = {
    [EFFORT_TYPE_ID.PURSUIT]: {
        primary: JOBS_ID.PIRATE_JOB,
        alternate: JOBS_ID.ARCHER_JOB,
        mismatched: JOBS_ID.MAGE_JOB,
    },
    [EFFORT_TYPE_ID.HEAVY_LIFT]: {
        primary: JOBS_ID.SOLDIER_JOB,
        alternate: JOBS_ID.PIRATE_JOB,
        mismatched: JOBS_ID.MAGE_JOB,
    },
    [EFFORT_TYPE_ID.ARCANE_RESEARCH]: {
        primary: JOBS_ID.MAGE_JOB,
        alternate: JOBS_ID.SOLDIER_JOB,
        mismatched: JOBS_ID.SOLDIER_JOB,
    },
};

export const EFFORT_DEFAULT_LEVEL: Level = 20;
export const EFFORT_DEFAULT_SLOTS = 1;
export const EFFORT_DEFAULT_DIFFICULTY: EffortDifficultyId = EFFORT_DIFFICULTY_ID.STANDARD;
export const EFFORT_DEFAULT_TYPE: EffortTypeId = EFFORT_TYPE_ID.PURSUIT;
export const EFFORT_POPUP_TTL_MS = 550;
