import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import type { Character } from '@rpg';
import {
    canAffordSkill,
    effectiveRangeOf,
    effectiveSkillRangeOf,
    getFight,
    isConsumableItem,
    pierceLineTargets,
    reachableTargets,
    resolveFight,
    rowEntriesOf,
    skillCostLabel,
    skillEffectSummary,
    skillUnavailableReason,
    specOf,
} from '@core';
import type { RangeOf, SkillSpec, WorldItem } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import {
    CombatArena,
    CombatBigField,
    CombatForecastCard,
    CombatPartyModal,
    CombatTurnStrip,
} from '../../components/combat';
import '../../components/combat/Combat.css';
import { RewardModal } from '../../components/missions/RewardModal';
import { SquadPickerView } from '../../components/team/SquadPickerView';
import type { SquadCrewEntry } from '../../components/team/SquadPickerView';
import { useToast } from '../../ui/toast';
import { Typography } from '../../ui/typography/Typography';
import {
    combatantOf,
    pickableSideOf,
    previewSkillAttack,
    previewTargets,
    selectionRulesOf,
    toggleTarget,
    useCombatController,
} from '../../state/combat';
import type { FormationSide } from '../../state/combat';
import { useActiveBattle, useSession, useSessionActions } from '../../state/session';
import type { PendingBattle } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';

type CommandMode = 'commands' | 'skills' | 'items' | 'targeting';

function rangeBannerLabel(range: RangeOf, pierceLine: boolean): string {
    if (pierceLine) return 'PIERCE LINE';
    if (range === 'short') return 'SHORT · 1 ROW';
    if (range === 'long') return 'LONG · 2 ROWS';
    return 'ALL ROWS';
}

function shortRowTag(position?: string): string {
    if (position === 'back') return 'BACK';
    if (position === 'center') return 'CTR';
    return 'FRONT';
}

/**
 * Combat route entry (`/combat/:combatId`).
 * Normal fights first present the FFT-style `SquadPickerView` so the player
 * chooses who deploys; transport runs (already picked), sandbox battleground
 * tests, and scripted `manualId` fights enter the arena directly.
 */
export function CombatScreen() {
    const { combatId = '' } = useParams();
    const session = useSession();
    const activeBattle = useActiveBattle();
    const { clearBattle } = useSessionActions();
    const { showToast } = useToast();
    const { navigate } = useNavigation();

    const battle: PendingBattle = activeBattle && activeBattle.fightId === combatId ?
        activeBattle :
        {
            fightId: combatId,
            placeId: session.currentPlaceId,
            missionId: '',
        };

    const fight = getFight(battle.fightId) ?? resolveFight(battle.fightId);

    const fixedAllyIds = useMemo(
        () => new Set(fight?.allyIds ?? []),
        [fight],
    );

    const fixedCrew = useMemo<SquadCrewEntry[]>(() => {
        const entries: SquadCrewEntry[] = [];
        for (const id of fight?.allyIds ?? []) {
            const ally = session.roster.character(id);
            if (ally) entries.push({ character: ally, role: 'npc' });
        }
        return entries;
    }, [fight, session]);

    const selectableHeroes = useMemo<Character[]>(() => {
        const seen = new Set<string>();
        const list: Character[] = [];
        for (const character of [...session.roster.all(), ...session.team.getAll()]) {
            if (seen.has(character.id) || fixedAllyIds.has(character.id)) continue;
            seen.add(character.id);
            list.push(character);
        }
        return list;
    }, [session, fixedAllyIds]);

    const maxSlots = session.squadLimit();

    const defaultSelectedIds = useMemo(() => {
        const activeLiving = session.team
            .getAll()
            .filter((character) => character.stats.hp > 0 && !fixedAllyIds.has(character.id))
            .map((character) => character.id);
        const initial = activeLiving.length > 0 ?
            activeLiving :
            selectableHeroes.map((character) => character.id);
        return initial.slice(0, maxSlots);
    }, [session, selectableHeroes, fixedAllyIds, maxSlots]);

    const [selectedIds, setSelectedIds] = useState<string[]>(defaultSelectedIds);
    const [confirmedParty, setConfirmedParty] = useState<Character[] | null>(null);

    useEffect(() => {
        setConfirmedParty(null);
        setSelectedIds(defaultSelectedIds);
    }, [battle.fightId, defaultSelectedIds]);

    const needsSquadPicker = Boolean(
        fight &&
        !battle.sandbox &&
        !battle.missionTransport &&
        !fight.manualId &&
        !battle.customParty &&
        !confirmedParty &&
        selectableHeroes.length > 0,
    );

    const handleCancelPicker = () => {
        clearBattle();
        if (battle.returnRoute) {
            navigate(battle.returnRoute, { replace: true });
            return;
        }
        const nextPlaceId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
        navigate(nextPlaceId ? { name: 'world', placeId: nextPlaceId } : { name: 'home' }, { replace: true });
    };

    if (needsSquadPicker) {
        return (
            <SquadPickerView
                title="Select Squad"
                confirmLabel="Fight!"
                confirmIcon={{ symbol: 'swords', color: 'var(--gold)' }}
                teamMembers={selectableHeroes}
                crew={fixedCrew}
                maxSlots={maxSlots}
                selectedIds={selectedIds}
                onToggleMember={(id) => {
                    setSelectedIds((current) => {
                        if (current.includes(id)) {
                            return current.filter((entry) => entry !== id);
                        }
                        if (current.length >= maxSlots) {
                            showToast(`Squad is full (max ${maxSlots}).`, { tone: 'danger' });
                            return current;
                        }
                        return [...current, id];
                    });
                }}
                onConfirm={() => {
                    const picked = selectableHeroes.filter((hero) => selectedIds.includes(hero.id));
                    if (picked.length === 0) return;
                    setConfirmedParty(picked);
                }}
                onCancel={handleCancelPicker}
            />
        );
    }

    const effectiveBattle: PendingBattle = confirmedParty ?
        { ...battle, customParty: confirmedParty } :
        battle;

    return <CombatBattleView battle={effectiveBattle} />;
}

/**
 * Live hybrid combat screen (`/combat/:combatId`).
 * Renders the 320x400 tactical arena (or 2-column squad view for >10 units),
 * turn-order Navbar strip, 48u ActionBar command/skill/item/target tray, and
 * RewardModal upon settlement.
 */
function CombatBattleView({ battle }: { battle: PendingBattle }) {
    const session = useSession();
    const { notify, clearBattle } = useSessionActions();
    const { navigate } = useNavigation();

    const stageRef = useRef<HTMLDivElement | null>(null);
    const controller = useCombatController(session, battle, stageRef, notify);

    const [mode, setMode] = useState<CommandMode>('commands');
    const [pendingSkillId, setPendingSkillId] = useState<string | null>(null);
    const [pendingItemId, setPendingItemId] = useState<string | null>(null);
    const [selection, setSelection] = useState<string[]>([]);
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [inspectedId, setInspectedId] = useState<string | null>(null);
    const [partyOpen, setPartyOpen] = useState(false);

    const activeId = controller.prompt?.actorId ?? controller.currentActorId ?? undefined;
    const manualTurn = Boolean(controller.prompt);

    useEffect(() => {
        setMode('commands');
        setPendingSkillId(null);
        setPendingItemId(null);
        setSelection([]);
        setFocusedTargetId(null);
    }, [activeId]);

    useEffect(() => {
        if (controller.endState) setPartyOpen(false);
    }, [controller.endState]);

    const handleExitBattle = () => {
        controller.dismissEndModal();
        clearBattle();
        if (battle.sandbox && battle.returnRoute) {
            navigate(battle.returnRoute, { replace: true });
            return;
        }
        if (battle.missionTransport && session.activeTransportRun()) {
            navigate(battle.returnRoute ?? { name: 'map' }, { replace: true });
            return;
        }
        const nextPlaceId = isPlaceId(session.currentPlaceId) ? session.currentPlaceId : undefined;
        navigate(nextPlaceId ? { name: 'world', placeId: nextPlaceId } : { name: 'home' }, { replace: true });
    };

    if (!controller.fight || !controller.setup) {
        return (
            <Layout
                hideCalendar
                top={<Typography variant="title">Combat</Typography>}
                bottom={
                    <ActionBar
                        size="lg"
                        cells={[]}
                        back={{ label: 'Back', wide: true, onClick: handleExitBattle }}
                    />
                }
            >
                <div className="combat-big-field">
                    <div className="combat-big-banner">
                        <Typography variant="title" color="danger">Unknown fight</Typography>
                        <Typography variant="body" color="muted">
                            Could not resolve fight: {battle.fightId}
                        </Typography>
                    </div>
                </div>
            </Layout>
        );
    }

    const { setup } = controller;
    const allCombatants = [...setup.allies, ...setup.enemies];
    const actor = activeId ? setup.allies.find((ally) => ally.id === activeId) : undefined;

    const skills: SkillSpec[] = (controller.prompt?.skills ?? [])
        .map((id) => specOf(id))
        .filter((spec): spec is SkillSpec => Boolean(spec));

    const consumableSlots = session.team.inventory
        .getAllItems()
        .filter((slot) => slot.quantity > 0 && isConsumableItem(slot.item as WorldItem))
        .map((slot) => ({
            item: slot.item as WorldItem,
            quantity: slot.quantity,
        }));

    const pendingSpec = pendingSkillId ? specOf(pendingSkillId) : undefined;
    const pendingItem = pendingItemId ?
        consumableSlots.find((slot) => slot.item.id === pendingItemId)?.item :
        undefined;
    const isItemTargeting = Boolean(pendingItem);
    const pickableSide = isItemTargeting ? 'any' : pickableSideOf(pendingSpec);

    const livingEnemies = setup.enemies.filter((entry) => entry.stats.hp > 0);
    const enemyRows = rowEntriesOf(livingEnemies);
    const activeRange: RangeOf = actor ?
        pendingSpec ?
            effectiveSkillRangeOf(pendingSpec, actor) :
            effectiveRangeOf(actor) :
        'short';
    const enforcesRange = !isItemTargeting && (!pendingSpec || pendingSpec.targeting === 'ENEMY');
    const isPierceLine = !isItemTargeting && Boolean(pendingSpec?.pierceLine);
    const reachableEnemyIds = new Set(
        reachableTargets(activeRange, enemyRows).map((entry) => entry.id),
    );
    const arenaReachableIds = mode === 'targeting' && enforcesRange ?
        reachableEnemyIds :
        undefined;

    const enemyTargets = (controller.prompt?.targets ?? []).map((id) => {
        const enemy = setup.enemies.find((entry) => entry.id === id);
        const reachable = !enforcesRange || reachableEnemyIds.size === 0 || reachableEnemyIds.has(id);
        const rowTag = shortRowTag(enemy?.position);
        const hpLabel = enemy ? `${Math.round(enemy.stats.hp)}/${Math.round(enemy.stats.totalHp)}` : '';
        return {
            id,
            label: enemy ? enemy.name : id,
            sub: reachable ? `${rowTag} · ${hpLabel}`.trim() : `${rowTag} · Blocked`,
            disabled: !reachable,
        };
    });
    const allyTargets = setup.allies
        .filter((entry) => entry.stats.hp > 0)
        .map((entry) => ({
            id: entry.id,
            label: entry.name,
            sub: `${shortRowTag(entry.position)} · ${Math.round(entry.stats.hp)}/${Math.round(entry.stats.totalHp)}`,
            disabled: false,
        }));

    const isAoeSkill = !isItemTargeting && (
        pendingSpec?.targeting === 'ALL_ENEMIES' || pendingSpec?.targeting === 'ALL_ALLIES'
    );
    const isPrefilledTargeting = isAoeSkill || (!isItemTargeting && pendingSpec?.targeting === 'SELF');

    const targetPool = isItemTargeting ?
        allyTargets.concat(enemyTargets) :
        pendingSpec ?
            pendingSpec.targeting === 'ALLY' || pendingSpec.targeting === 'ALL_ALLIES' ?
                allyTargets :
                pendingSpec.targeting === 'ANY' ?
                    enemyTargets.concat(allyTargets) :
                    enemyTargets :
            enemyTargets;

    const selectablePoolCount = targetPool.filter((entry) => !entry.disabled).length;
    const rawPickCount = isItemTargeting ? 1 : Math.max(1, pendingSpec?.numberOfTargets ?? 1);
    const pickCount = isPrefilledTargeting ?
        Math.max(1, selection.length) :
        Math.min(rawPickCount, Math.max(1, selectablePoolCount));
    const rules = selectionRulesOf({
        targeting: isItemTargeting ? 'ANY' : (pendingSpec?.targeting ?? 'ENEMY'),
        count: isPrefilledTargeting ? 0 : pickCount,
        poolSize: selectablePoolCount,
    });

    const previewProbeTarget = targetPool[0] ?
        allCombatants.find((entry) => entry.id === targetPool[0].id) ?? actor :
        actor;
    const skillHasPreview = Boolean(
        !isItemTargeting &&
        pendingSpec &&
        actor &&
        previewProbeTarget &&
        previewSkillAttack(pendingSpec, actor, previewProbeTarget),
    );

    const isConfirming = !isItemTargeting &&
        mode === 'targeting' &&
        selection.length >= pickCount &&
        Boolean(selection[0]);
    const selectedCharacters = isConfirming ?
        selection
            .map((id) => allCombatants.find((entry) => entry.id === id))
            .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)) :
        [];
    const forecastEntries = isConfirming && actor ?
        previewTargets(actor, selectedCharacters, pendingSpec) :
        [];
    const focusedEntry = forecastEntries.find((entry) => entry.targetId === focusedTargetId) ??
        forecastEntries[0];
    const forecastTarget = focusedEntry ?
        allCombatants.find((entry) => entry.id === focusedEntry.targetId) :
        selectedCharacters[0];
    const focusedIndex = focusedEntry ?
        forecastEntries.findIndex((entry) => entry.targetId === focusedEntry.targetId) :
        0;

    const resetSelection = () => {
        setMode('commands');
        setPendingSkillId(null);
        setPendingItemId(null);
        setSelection([]);
        setFocusedTargetId(null);
    };

    const commitSelection = () => {
        if (!selection[0]) return;
        if (pendingSkillId) {
            if (isPrefilledTargeting) {
                controller.pickSkill(pendingSkillId);
            } else {
                controller.pickSkill(pendingSkillId, selection);
            }
        } else {
            controller.pickTarget(selection[0]);
        }
        setInspectedId(null);
        resetSelection();
    };

    const cancelTargeting = () => {
        if (isItemTargeting) {
            setPendingItemId(null);
            setSelection([]);
            setFocusedTargetId(null);
            setMode('items');
            return;
        }
        if (selection[0] && !isPrefilledTargeting) {
            setSelection([]);
            setFocusedTargetId(null);
            return;
        }
        resetSelection();
    };

    const chooseSkill = (spec: SkillSpec) => {
        if (spec.consumableCommand) {
            setPendingSkillId(null);
            setPendingItemId(null);
            setSelection([]);
            setMode('items');
            return;
        }
        if (spec.targeting === 'ALL_ENEMIES' || spec.targeting === 'ALL_ALLIES') {
            const sideTargets = spec.targeting === 'ALL_ENEMIES' ? enemyTargets : allyTargets;
            const sideIds = sideTargets.map((entry) => entry.id);
            const probe = sideIds[0] ?
                allCombatants.find((entry) => entry.id === sideIds[0]) :
                undefined;
            const confirmable = Boolean(actor && probe && previewSkillAttack(spec, actor, probe));
            if (!confirmable || sideIds.length === 0) {
                controller.pickSkill(spec.id);
                resetSelection();
                return;
            }
            setPendingSkillId(spec.id);
            setPendingItemId(null);
            setSelection(sideIds);
            setFocusedTargetId(sideIds[0]);
            setMode('targeting');
            return;
        }
        const confirmable = actor ? previewSkillAttack(spec, actor, actor) !== undefined : false;
        if (spec.targeting === 'SELF') {
            if (!confirmable) {
                controller.pickSkill(spec.id);
                resetSelection();
                return;
            }
            setPendingSkillId(spec.id);
            setPendingItemId(null);
            setSelection(actor ? [actor.id] : []);
            setFocusedTargetId(actor?.id ?? null);
            setMode('targeting');
            return;
        }
        setPendingSkillId(spec.id);
        setPendingItemId(null);
        setSelection([]);
        setFocusedTargetId(null);
        setMode('targeting');
    };

    const selectTargetId = (id: string) => {
        if (pendingItemId) {
            controller.pickItem(pendingItemId, id);
            setInspectedId(null);
            resetSelection();
            return;
        }
        if (enforcesRange && reachableEnemyIds.size > 0 && !reachableEnemyIds.has(id)) {
            return;
        }
        if (isPierceLine && pendingSkillId) {
            const piercedIds = pierceLineTargets(id, enemyRows).map((entry) => entry.id);
            if (!skillHasPreview) {
                controller.pickSkill(pendingSkillId, id);
                setInspectedId(null);
                resetSelection();
                return;
            }
            setSelection(piercedIds.length > 0 ? piercedIds : [id]);
            setFocusedTargetId(piercedIds[0] ?? id);
            return;
        }
        if (pendingSkillId && !skillHasPreview) {
            controller.pickSkill(pendingSkillId, id);
            setInspectedId(null);
            resetSelection();
            return;
        }
        setSelection((current) => (
            pickCount > 1 ?
                toggleTarget(current, id, rules) :
                [id]
        ));
    };

    const handleArenaUnitClick = (characterId: string, _side: FormationSide, pickable: boolean) => {
        if (partyOpen) return;
        if (isConfirming && forecastEntries.some((entry) => entry.targetId === characterId)) {
            setFocusedTargetId(characterId);
            return;
        }
        if (mode === 'targeting' && pickable) {
            selectTargetId(characterId);
            return;
        }
        setInspectedId(characterId);
    };

    const cycleFocusedTarget = () => {
        if (forecastEntries.length <= 1) return;
        const nextIndex = (Math.max(0, focusedIndex) + 1) % forecastEntries.length;
        setFocusedTargetId(forecastEntries[nextIndex]?.targetId ?? null);
    };

    const renderActionBar = () => {
        if (partyOpen) {
            return (
                <ActionBar
                    size="lg"
                    cells={[]}
                    back={{ label: 'Back', slot: 7, wide: true, onClick: () => setPartyOpen(false) }}
                />
            );
        }

        if (manualTurn && mode === 'items') {
            const itemCells: ActionBarCell[] = consumableSlots.map(({ item, quantity }) => ({
                id: `consumable-${item.id}`,
                label: item.name,
                sub: item.definition.combatSummary ?? 'Consumable',
                badge: `×${quantity}`,
                icon: { symbol: 'healing', color: 'var(--heal)' },
                accent: 'heal',
                onClick: () => {
                    setPendingItemId(item.id);
                    setPendingSkillId(null);
                    setSelection([]);
                    setFocusedTargetId(null);
                    setMode('targeting');
                },
            }));
            return (
                <ActionBar
                    size="lg"
                    banner="Objects · Pick consumable"
                    cells={itemCells}
                    back={{ label: 'Back', onClick: () => setMode('skills') }}
                />
            );
        }

        if (manualTurn && mode === 'skills') {
            const skillCells: ActionBarCell[] = skills.map((spec) => {
                if (spec.consumableCommand) {
                    const hasConsumables = consumableSlots.length > 0;
                    return {
                        id: spec.id,
                        label: spec.name,
                        sub: hasConsumables ? `${consumableSlots.length} items` : 'Empty bag',
                        tip: spec.description,
                        icon: { symbol: 'backpack', color: 'var(--heal)' },
                        accent: 'heal',
                        disabled: !hasConsumables,
                        disabledReason: 'No consumable items in inventory.',
                        onClick: () => chooseSkill(spec),
                    };
                }
                const uses = actor ? setup.combat.skillUsesOf(actor.id, spec.id) : 0;
                const usable = actor ? canAffordSkill(spec, actor, uses) : false;
                return {
                    id: spec.id,
                    label: spec.name,
                    sub: skillCostLabel(spec, uses),
                    tip: skillEffectSummary(spec),
                    icon: { symbol: 'auto_awesome', color: 'var(--info)' },
                    accentColor: 'var(--info)',
                    disabled: !usable,
                    disabledReason: actor ? skillUnavailableReason(spec, actor, uses) : 'Wait for your turn.',
                    onClick: () => chooseSkill(spec),
                };
            });
            return (
                <ActionBar
                    size="lg"
                    cells={skillCells}
                    back={{ label: 'Cancel', onClick: () => setMode('commands') }}
                />
            );
        }

        if (manualTurn && mode === 'targeting' && (targetPool.length > 0 || isPrefilledTargeting)) {
            if (isConfirming && actor && forecastTarget) {
                const defenderIsEnemy = setup.enemies.some((entry) => entry.id === forecastTarget.id);
                const multiCount = forecastEntries.length;
                const confirmLabel = pendingSpec ? pendingSpec.name : 'Attack';
                const defenderIndexLabel = multiCount > 1 ?
                    `${Math.max(0, focusedIndex) + 1}/${multiCount}` :
                    undefined;
                const confirmCells: ActionBarCell[] = [
                    {
                        id: 'forecast-attacker',
                        label: actor.name,
                        slot: 1,
                        custom: <CombatForecastCard combatant={combatantOf(actor)} />,
                    },
                    {
                        id: 'forecast-defender',
                        label: forecastTarget.name,
                        slot: 2,
                        custom: (
                            <CombatForecastCard
                                combatant={combatantOf(forecastTarget)}
                                enemy={defenderIsEnemy}
                                indexLabel={defenderIndexLabel}
                                onClick={multiCount > 1 ? cycleFocusedTarget : undefined}
                            />
                        ),
                    },
                    {
                        id: 'forecast-confirm',
                        label: 'Confirm',
                        sub: confirmLabel,
                        icon: { symbol: 'check', color: 'var(--gold-bright)' },
                        accent: 'gold',
                        slot: 8,
                        onClick: commitSelection,
                    },
                ];
                return (
                    <ActionBar
                        size="lg"
                        cells={confirmCells}
                        back={{ label: 'Back', slot: 7, onClick: cancelTargeting }}
                    />
                );
            }

            const targetCells: ActionBarCell[] = targetPool.map((target) => {
                const hits = selection.filter((entry) => entry === target.id).length;
                const mark = hits > 1 ? `✓×${hits}` : hits === 1 ? '✓' : undefined;
                const isAlly = setup.allies.some((entry) => entry.id === target.id);
                return {
                    id: target.id,
                    label: target.label,
                    sub: target.sub,
                    icon: {
                        symbol: isItemTargeting ? (isAlly ? 'healing' : 'gps_fixed') : 'gps_fixed',
                        color: isItemTargeting && isAlly ? 'var(--heal)' : 'var(--danger)',
                    },
                    accent: isItemTargeting && isAlly ? 'heal' : 'danger',
                    selected: hits > 0,
                    disabled: target.disabled,
                    disabledReason: 'Out of range — front row blocks this target.',
                    mark,
                    onClick: () => selectTargetId(target.id),
                };
            });

            const rangeLabel = enforcesRange ? ` · ${rangeBannerLabel(activeRange, isPierceLine)}` : '';
            const banner = pendingItem ?
                `${pendingItem.name} · Any target` :
                pendingSpec ?
                    `${pendingSpec.name}${rangeLabel}` :
                    `Attack${rangeLabel}`;
            return (
                <ActionBar
                    size="lg"
                    banner={banner}
                    cells={targetCells}
                    back={{ label: isItemTargeting ? 'Back' : 'Cancel', onClick: cancelTargeting }}
                />
            );
        }

        const commandCells: ActionBarCell[] = [
            {
                id: 'attack',
                label: 'Attack',
                sub: manualTurn ? 'Pick target' : 'Waiting...',
                icon: { symbol: 'swords', color: 'var(--danger)' },
                accent: 'danger',
                disabled: !manualTurn,
                disabledReason: 'Wait for your turn.',
                onClick: () => {
                    setPendingSkillId(null);
                    setPendingItemId(null);
                    setSelection([]);
                    setMode('targeting');
                },
            },
            {
                id: 'skills',
                label: 'Skills',
                sub: skills.length > 0 ? `${skills.length} available` : 'None',
                icon: { symbol: 'auto_awesome', color: 'var(--info)' },
                accentColor: 'var(--info)',
                disabled: !manualTurn || skills.length === 0,
                disabledReason: skills.length === 0 ? 'No skills available.' : 'Wait for your turn.',
                onClick: () => setMode('skills'),
            },
            {
                id: 'party',
                label: 'Party',
                sub: 'Roster & stats',
                icon: { symbol: 'groups', color: 'var(--gold)' },
                accent: 'gold',
                onClick: () => setPartyOpen(true),
            },
            {
                id: 'flee',
                label: 'Flee',
                sub: 'Retreat',
                icon: { symbol: 'directions_run', color: 'var(--danger)' },
                accent: 'danger',
                disabled: Boolean(controller.endState),
                onClick: controller.flee,
            },
        ];

        return <ActionBar size="lg" cells={commandCells} />;
    };

    const bigPromptText = manualTurn && actor ?
        `${actor.name} is up — pick an action.` :
        'The battle rages on...';

    return (
        <div className="combat-screen-shell">
            <Layout
                hideCalendar
                top={
                    <>
                        <div className="combat-nav-left">
                            <CombatTurnStrip
                                allies={setup.allies}
                                enemies={setup.enemies}
                                order={controller.upcoming}
                                activeId={activeId}
                            />
                            <Typography variant="caption" color="muted" truncate>
                                R{controller.round}
                            </Typography>
                        </div>
                        <Typography variant="caption" color="gold">
                            {manualTurn ? 'YOUR TURN' : 'BATTLE'}
                        </Typography>
                    </>
                }
                bottom={renderActionBar()}
            >
                <div className="combat-stage" ref={stageRef}>
                    {controller.smallArena ? (
                        <CombatArena
                            allies={setup.allies}
                            enemies={setup.enemies}
                            activeId={activeId}
                            inspectedId={inspectedId ?? undefined}
                            targeting={mode === 'targeting'}
                            pickableSide={pickableSide}
                            reachableIds={arenaReachableIds}
                            selection={selection}
                            forecastEntries={isConfirming ? forecastEntries : undefined}
                            forecastSkillName={pendingSpec?.name}
                            focusedTargetId={focusedEntry?.targetId}
                            acting={controller.acting}
                            effects={controller.effects}
                            hits={controller.hits}
                            onUnitClick={handleArenaUnitClick}
                            onFocusTarget={setFocusedTargetId}
                            onEffectDone={controller.removeEffect}
                            onHitDone={controller.removeHit}
                        />
                    ) : (
                        <CombatBigField
                            allies={setup.allies}
                            enemies={setup.enemies}
                            activeId={activeId}
                            selection={selection}
                            promptText={bigPromptText}
                            hits={controller.hits}
                            onSelectUnit={(id, enemy) => {
                                if (partyOpen) return;
                                if (mode === 'targeting' && (
                                    pickableSide === 'any' ||
                                    (enemy && pickableSide === 'enemy') ||
                                    (!enemy && pickableSide === 'ally')
                                )) {
                                    if (enemy && enforcesRange && reachableEnemyIds.size > 0 && !reachableEnemyIds.has(id)) {
                                        setInspectedId(id);
                                        return;
                                    }
                                    selectTargetId(id);
                                } else {
                                    setInspectedId(id);
                                }
                            }}
                            onHitDone={controller.removeHit}
                        />
                    )}

                    {controller.log && !controller.endState ? (
                        <div className="combat-toast" role="status">
                            <Typography variant="label" color="accent">{controller.log}</Typography>
                        </div>
                    ) : null}

                    {partyOpen ? (
                        <CombatPartyModal
                            allies={setup.allies}
                            order={controller.upcoming}
                            onClose={() => setPartyOpen(false)}
                        />
                    ) : null}

                    <Outlet />
                </div>
            </Layout>

            {controller.endState ? (
                <RewardModal
                    summary={controller.endState.summary}
                    reportData={{
                        report: controller.endState.report,
                        sides: [
                            { name: 'Allies', ids: setup.allies.map((entry) => entry.id) },
                            { name: 'Enemies', ids: setup.enemies.map((entry) => entry.id) },
                        ],
                        nameOf: (id) =>
                            allCombatants.find((entry) => entry.id === id)?.name ?? id,
                    }}
                    onContinue={handleExitBattle}
                />
            ) : null}
        </div>
    );
}
