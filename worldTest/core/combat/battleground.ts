import type { Character } from '../../../src';
import { DEFAULT_TEST_VARIANCE_PERCENT } from '../config/growth';
import { intervalFromSpeed } from '../config/speed';
import { defenceMultiplierForStat } from '../constants/damage';
import { ITEMS } from '../constants/items';
import { jobById } from '../jobs/rules';
import { JOBS_ID } from '../types/jobs';
import type { JobsId } from '../types/jobs';
import { characterGenerator } from '../generators/characterGenerator';
import { JOB_LEVEL_CAP, ownedJobSkills, specForSkill } from '../jobs/progression';
import { specOf } from '../skills';
import type { SkillSpec } from '../skills';
import { AI_PROFILES } from './combatAi';
import type { CharacterAiProfile } from './combatAi';
import { HybridCombat } from './hybridCombat';
import type { HybridAutoEvent, HybridCombatant } from './hybridCombat';
import { effectiveRangeOf } from './range';
import type { RangeOf, RowPosition } from './range';

export type BattlegroundAiKey = 'auto' | 'brute' | 'archer' | 'mage' | 'hexer' | 'guardian' | 'healer';

export type BattlegroundUnitSpec = {
    id: string;
    name: string;
    jobId: JobsId;
    level: number;
    jobLevel?: number;
    position: RowPosition;
    ai?: BattlegroundAiKey;
    withGear?: boolean;
    skills?: string[];
    seed?: number;
    variancePercent?: number;
    handicapPercent?: number;
};

export type BattlegroundPreset = {
    id: string;
    label: string;
    summary: string;
    allies: BattlegroundUnitSpec[];
    enemies: BattlegroundUnitSpec[];
};

export type UnitStatSummary = {
    id: string;
    name: string;
    jobTitle: string;
    level: number;
    position: RowPosition;
    range: RangeOf;
    hp: number;
    attack: number;
    magic: number;
    defence: number;
    physMitPercent: number;
    magicDefence: number;
    magMitPercent: number;
    speed: number;
    interval: number;
    critChance: number;
};

export type BattlegroundUnitReport = {
    id: string;
    name: string;
    jobId: JobsId;
    level: number;
    position: RowPosition;
    stats: UnitStatSummary;
    survivalRate: number;
    avgRemainingHp: number;
    avgDamageDealt: number;
    avgDamageTaken: number;
    avgKills: number;
    avgActions: number;
};

export type BattlegroundLogLine = {
    tick: number;
    side: 'ally' | 'enemy';
    actorName: string;
    actionLabel: string;
    targetNames: string[];
    damage: number;
    heal: number;
    note?: string;
};

export type BattlegroundSimResult = {
    runs: number;
    allyWins: number;
    enemyWins: number;
    draws: number;
    avgTicks: number;
    avgActions: number;
    allies: BattlegroundUnitReport[];
    enemies: BattlegroundUnitReport[];
    sampleLog: BattlegroundLogLine[];
};

function starterGearFor(jobId: JobsId) {
    switch (jobId) {
    case JOBS_ID.SOLDIER_JOB:
        return {
            hand: ITEMS.sword,
            secondHand: ITEMS.shield,
            armor: ITEMS.iron_chestplate,
        };
    case JOBS_ID.ARCHER_JOB:
        return {
            hand: ITEMS.bow,
            armor: ITEMS.leather_armor,
        };
    case JOBS_ID.MAGE_JOB:
        return {
            hand: ITEMS.staff,
            armor: ITEMS.mage_robe,
        };
    case JOBS_ID.PIRATE_JOB:
        return {
            hand: ITEMS.sword,
            armor: ITEMS.leather_armor,
        };
    default:
        return {
            hand: ITEMS.sword,
        };
    }
}

function defaultAiFor(jobId: JobsId, explicit?: BattlegroundAiKey): CharacterAiProfile | undefined {
    if (explicit && explicit !== 'auto') {
        return AI_PROFILES[explicit];
    }
    switch (jobId) {
    case JOBS_ID.SOLDIER_JOB:
        return AI_PROFILES.guardian;
    case JOBS_ID.MAGE_JOB:
        return AI_PROFILES.mage;
    case JOBS_ID.ARCHER_JOB:
        return AI_PROFILES.archer;
    case JOBS_ID.PIRATE_JOB:
        return AI_PROFILES.brute;
    default:
        return AI_PROFILES.brute;
    }
}

export function buildBattlegroundUnit(spec: BattlegroundUnitSpec): Character {
    const job = jobById(spec.jobId);
    const gear = spec.withGear ? starterGearFor(spec.jobId) : {};
    return characterGenerator({
        id: spec.id,
        name: spec.name,
        job,
        level: Math.max(1, Math.min(100, Math.round(spec.level))),
        jobLevel: spec.jobLevel ?? JOB_LEVEL_CAP,
        position: spec.position,
        ai: defaultAiFor(spec.jobId, spec.ai),
        skills: spec.skills,
        seed: spec.seed,
        variancePercent: spec.variancePercent ?? DEFAULT_TEST_VARIANCE_PERCENT,
        handicapPercent: spec.handicapPercent,
        ...gear,
    });
}

export function mitigationPercentOf(stat: number): number {
    return Math.round((1 - defenceMultiplierForStat(stat)) * 100);
}

export function statSummaryOf(character: Character): UnitStatSummary {
    const job = character.jobId ? jobById(character.jobId) : undefined;
    const defence = Math.round(character.getStat('defence'));
    const magicDefence = Math.round(character.getStat('magicDefence'));
    const speed = Math.round(character.getStat('speed'));
    const rawPos = character.position as RowPosition | undefined;
    const position: RowPosition = rawPos === 'center' || rawPos === 'back' ? rawPos : 'front';
    return {
        id: character.id,
        name: character.name,
        jobTitle: job?.title ?? 'Adventurer',
        level: character.experience.level,
        position,
        range: effectiveRangeOf(character),
        hp: Math.round(character.stats.totalHp),
        attack: Math.round(character.getStat('attack')),
        magic: Math.round(character.getStat('magic')),
        defence,
        physMitPercent: mitigationPercentOf(defence),
        magicDefence,
        magMitPercent: mitigationPercentOf(magicDefence),
        speed,
        interval: intervalFromSpeed(speed),
        critChance: Math.round(character.getStat('critChance')),
    };
}

function skillsOfUnit(character: Character): SkillSpec[] {
    const ids = character.skillIds && character.skillIds.length > 0 ?
        character.skillIds :
        ownedJobSkills(character);
    const specs: SkillSpec[] = [];
    for (const id of ids) {
        const spec = specForSkill(character, id);
        if (spec) specs.push(spec);
    }
    return specs;
}

export const BATTLEGROUND_PRESETS: readonly BattlegroundPreset[] = [
    {
        id: 'lv20_vs_ai_trial',
        label: 'Lv.20 vs AI Trial (4× Lv.3)',
        summary: 'Test Hero Lv.20 Soldier vs the 4× Lv.3 AI Trial squad.',
        allies: [
            {
                id: 'bg_ally_1',
                name: 'Test Hero',
                jobId: JOBS_ID.SOLDIER_JOB,
                level: 20,
                jobLevel: JOB_LEVEL_CAP,
                position: 'front',
                ai: 'brute',
                withGear: false,
            },
        ],
        enemies: [
            {
                id: 'bg_enemy_1',
                name: 'Brute',
                jobId: JOBS_ID.SOLDIER_JOB,
                level: 3,
                jobLevel: 5,
                position: 'front',
                ai: 'brute',
                skills: ['stand', 'derribo', 'shield_bash'],
            },
            {
                id: 'bg_enemy_2',
                name: 'Hexer',
                jobId: JOBS_ID.MAGE_JOB,
                level: 3,
                jobLevel: 5,
                position: 'center',
                ai: 'hexer',
                skills: ['escorbuto', 'perno_magico', 'healing_whispers'],
            },
            {
                id: 'bg_enemy_3',
                name: 'Guardian',
                jobId: JOBS_ID.SOLDIER_JOB,
                level: 3,
                jobLevel: 5,
                position: 'front',
                ai: 'guardian',
                skills: ['stand', 'cover', 'shield_bash'],
            },
            {
                id: 'bg_enemy_4',
                name: 'Healer',
                jobId: JOBS_ID.MAGE_JOB,
                level: 3,
                jobLevel: 5,
                position: 'back',
                ai: 'healer',
                skills: ['healing_whispers', 'nature_salve', 'cure'],
            },
        ],
    },
    {
        id: 'trio_lv10',
        label: '3v3 Triangle (Lv.10)',
        summary: 'Soldier (F) + Mage (C) + Archer (B) mirror match with starter gear.',
        allies: [
            { id: 'bg_ally_1', name: 'A-Soldier', jobId: JOBS_ID.SOLDIER_JOB, level: 10, position: 'front', ai: 'guardian', withGear: true },
            { id: 'bg_ally_2', name: 'A-Mage', jobId: JOBS_ID.MAGE_JOB, level: 10, position: 'center', ai: 'mage', withGear: true },
            { id: 'bg_ally_3', name: 'A-Archer', jobId: JOBS_ID.ARCHER_JOB, level: 10, position: 'back', ai: 'archer', withGear: true },
        ],
        enemies: [
            { id: 'bg_enemy_1', name: 'E-Soldier', jobId: JOBS_ID.SOLDIER_JOB, level: 10, position: 'front', ai: 'guardian', withGear: true },
            { id: 'bg_enemy_2', name: 'E-Mage', jobId: JOBS_ID.MAGE_JOB, level: 10, position: 'center', ai: 'mage', withGear: true },
            { id: 'bg_enemy_3', name: 'E-Archer', jobId: JOBS_ID.ARCHER_JOB, level: 10, position: 'back', ai: 'archer', withGear: true },
        ],
    },
    {
        id: 'duel_soldier_mage',
        label: '1v1 Soldier vs Mage (Lv.10)',
        summary: 'Tests whether magic melts physical tanks.',
        allies: [
            { id: 'bg_ally_1', name: 'Soldier', jobId: JOBS_ID.SOLDIER_JOB, level: 10, position: 'front', ai: 'brute', withGear: true },
        ],
        enemies: [
            { id: 'bg_enemy_1', name: 'Mage', jobId: JOBS_ID.MAGE_JOB, level: 10, position: 'back', ai: 'mage', withGear: true },
        ],
    },
    {
        id: 'duel_archer_mage',
        label: '1v1 Archer vs Mage (Lv.10)',
        summary: 'Tests fast backline archer against fragile mage.',
        allies: [
            { id: 'bg_ally_1', name: 'Archer', jobId: JOBS_ID.ARCHER_JOB, level: 10, position: 'back', ai: 'archer', withGear: true },
        ],
        enemies: [
            { id: 'bg_enemy_1', name: 'Mage', jobId: JOBS_ID.MAGE_JOB, level: 10, position: 'back', ai: 'mage', withGear: true },
        ],
    },
    {
        id: 'duel_soldier_archer',
        label: '1v1 Soldier vs Archer (Lv.10)',
        summary: 'Tests tanky soldier vs fast fragile archer.',
        allies: [
            { id: 'bg_ally_1', name: 'Soldier', jobId: JOBS_ID.SOLDIER_JOB, level: 10, position: 'front', ai: 'brute', withGear: true },
        ],
        enemies: [
            { id: 'bg_enemy_1', name: 'Archer', jobId: JOBS_ID.ARCHER_JOB, level: 10, position: 'back', ai: 'archer', withGear: true },
        ],
    },
];

type UnitAccum = {
    survived: number;
    remainingHp: number;
    damageDealt: number;
    damageTaken: number;
    kills: number;
    actions: number;
};

/**
 * Runs 1..N full headless AI-vs-AI simulations using the real HybridCombat engine
 * and returns aggregated win rates, per-unit metrics, and a sample turn log.
 */
export function simulateBattleground(
    allySpecs: readonly BattlegroundUnitSpec[],
    enemySpecs: readonly BattlegroundUnitSpec[],
    runs = 1,
): BattlegroundSimResult {
    const safeRuns = Math.max(1, Math.min(50, Math.round(runs)));
    const accum = new Map<string, UnitAccum>();
    const ensure = (id: string): UnitAccum => {
        let entry = accum.get(id);
        if (!entry) {
            entry = { survived: 0, remainingHp: 0, damageDealt: 0, damageTaken: 0, kills: 0, actions: 0 };
            accum.set(id, entry);
        }
        return entry;
    };
    for (const spec of [...allySpecs, ...enemySpecs]) ensure(spec.id);

    let allyWins = 0;
    let enemyWins = 0;
    let draws = 0;
    let totalTicks = 0;
    let totalActions = 0;
    const sampleLog: BattlegroundLogLine[] = [];

    const baselineAllies = allySpecs.map((spec) => statSummaryOf(buildBattlegroundUnit(spec)));
    const baselineEnemies = enemySpecs.map((spec) => statSummaryOf(buildBattlegroundUnit(spec)));

    for (let runIndex = 0; runIndex < safeRuns; runIndex++) {
        const allies = allySpecs.map(buildBattlegroundUnit);
        const enemies = enemySpecs.map(buildBattlegroundUnit);
        const allyIds = new Set(allies.map((entry) => entry.id));
        const nameOf = new Map<string, string>();
        for (const unit of [...allies, ...enemies]) nameOf.set(unit.id, unit.name);

        const combatants: HybridCombatant[] = [
            ...allies.map((character) => ({
                character,
                interval: intervalFromSpeed(character.getStat('speed')),
                side: 'left' as const,
                manual: false,
                skills: skillsOfUnit(character),
            })),
            ...enemies.map((character) => ({
                character,
                interval: intervalFromSpeed(character.getStat('speed')),
                side: 'right' as const,
                manual: false,
                skills: skillsOfUnit(character),
            })),
        ];

        const combat = new HybridCombat(combatants, { maxTicks: 1800 });
        let runActions = 0;
        let lastTick = 0;
        let winner: 'left' | 'right' | 'draw' = 'draw';

        while (runActions < 400) {
            const event = combat.next();
            if (!event) break;
            if (event.kind === 'end') {
                winner = event.winner;
                break;
            }
            if (event.kind === 'manual') break;
            const auto: HybridAutoEvent = event;
            runActions += 1;
            lastTick = auto.tick;

            const actorAcc = ensure(auto.actorId);
            actorAcc.actions += 1;

            const targetHits = auto.effects && auto.effects.length > 0 ?
                auto.effects :
                auto.targetId ?
                    [{ targetId: auto.targetId, damage: auto.damage, heal: auto.heal ?? 0 }] :
                    [];
            let totalDmg = 0;
            for (const hit of targetHits) {
                const dmg = Math.max(0, Math.round(hit.damage));
                totalDmg += dmg;
                actorAcc.damageDealt += dmg;
                ensure(hit.targetId).damageTaken += dmg;
            }
            if (auto.kills && auto.kills.length > 0) {
                for (const kill of auto.kills) ensure(kill.killerId).kills += 1;
            } else if (!auto.targetAlive && auto.targetId) {
                actorAcc.kills += 1;
            }

            if (runIndex === 0 && sampleLog.length < 40) {
                const targets = (auto.targetIds ?? (auto.targetId ? [auto.targetId] : []))
                    .map((id) => nameOf.get(id) ?? id);
                const skillLabel = auto.skillId ? (specOf(auto.skillId)?.name ?? auto.skillId) : 'Attack';
                sampleLog.push({
                    tick: auto.tick,
                    side: allyIds.has(auto.actorId) ? 'ally' : 'enemy',
                    actorName: nameOf.get(auto.actorId) ?? auto.actorId,
                    actionLabel: skillLabel,
                    targetNames: targets,
                    damage: totalDmg,
                    heal: Math.round(auto.heal ?? 0),
                    note: auto.note,
                });
            }
        }

        combat.dispose();
        if (winner === 'left') allyWins += 1;
        else if (winner === 'right') enemyWins += 1;
        else draws += 1;

        totalTicks += lastTick;
        totalActions += runActions;

        for (const unit of [...allies, ...enemies]) {
            const entry = ensure(unit.id);
            const hp = Math.max(0, Math.round(unit.stats.hp));
            if (hp > 0) entry.survived += 1;
            entry.remainingHp += hp;
        }
    }

    const buildReport = (
        specs: readonly BattlegroundUnitSpec[],
        statsList: UnitStatSummary[],
    ): BattlegroundUnitReport[] => specs.map((spec, index) => {
        const entry = ensure(spec.id);
        return {
            id: spec.id,
            name: spec.name,
            jobId: spec.jobId,
            level: spec.level,
            position: spec.position,
            stats: statsList[index],
            survivalRate: Math.round((entry.survived / safeRuns) * 100),
            avgRemainingHp: Math.round(entry.remainingHp / safeRuns),
            avgDamageDealt: Math.round(entry.damageDealt / safeRuns),
            avgDamageTaken: Math.round(entry.damageTaken / safeRuns),
            avgKills: Math.round((entry.kills / safeRuns) * 10) / 10,
            avgActions: Math.round((entry.actions / safeRuns) * 10) / 10,
        };
    });

    return {
        runs: safeRuns,
        allyWins,
        enemyWins,
        draws,
        avgTicks: Math.round(totalTicks / safeRuns),
        avgActions: Math.round(totalActions / safeRuns),
        allies: buildReport(allySpecs, baselineAllies),
        enemies: buildReport(enemySpecs, baselineEnemies),
        sampleLog,
    };
}
