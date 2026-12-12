import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Character } from '@rpg';
import { heldJobOf, passiveSkillIdsOf, specOf } from '@core';
import { COMBAT_ARENA_GEOMETRY } from '../../constants/combat';
import { SPRITES, spriteBoxStyle, spriteFrameStyle, spriteRoleOf, spriteScaleFor } from '../../assets/sprites';
import type { SpriteAnimation, SpriteSet } from '../../assets/sprites';
import type { BattleEffect } from '../../assets/effects';
import {
    DEFAULT_GROUND_BAND,
    layoutByPosition,
    spriteBoxFor,
} from '../../state/combat';
import type {
    FloatingHit,
    ForecastTargetEntry,
    FormationPlacement,
    FormationSide,
    GroundBand,
    PickableSide,
} from '../../state/combat';
import { Bar } from '../../ui/bars';
import { Typography } from '../../ui/typography/Typography';
import { StatusChips } from './StatusChips';
import type { StatusTipPayload } from './StatusChips';
import { CombatForecast } from './CombatForecast';
import { FloatingDamageLayer } from './FloatingDamageLayer';

type ArenaSpot = {
    character: Character;
    side: FormationSide;
    placement: FormationPlacement | undefined;
};

function ArenaEntity({
    character,
    side,
    x,
    y,
    spriteBox,
    active,
    targeted,
    inspected,
    outOfRange,
    acting,
    actingNonce,
    onClick,
    onTip,
}: {
    character: Character;
    side: FormationSide;
    x: number;
    y: number;
    spriteBox: number;
    active?: boolean;
    targeted?: boolean;
    inspected?: boolean;
    outOfRange?: boolean;
    acting?: boolean;
    actingNonce?: number;
    onClick?: () => void;
    onTip?: (tip: StatusTipPayload | null) => void;
}) {
    const hp = Math.round(character.stats.hp);
    const maxHp = Math.round(character.stats.totalHp);
    const barrier = Math.round(character.vitals.barrier);
    const mana = Math.round(character.stats.mana ?? 0);
    const totalMana = Math.round(character.stats.totalMana ?? 0);
    const sheet: SpriteSet = SPRITES[spriteRoleOf(character) ?? 'warrior'];
    const attackAnim = sheet.attack;

    const [posing, setPosing] = useState(false);
    const [poseFrame, setPoseFrame] = useState(0);
    useEffect(() => {
        if (!acting || !attackAnim) {
            setPosing(false);
            return;
        }
        setPosing(true);
        setPoseFrame(0);
        let current = 0;
        const timer = window.setInterval(() => {
            current += 1;
            if (current >= attackAnim.frames) {
                window.clearInterval(timer);
                setPosing(false);
                return;
            }
            setPoseFrame(current);
        }, attackAnim.frameMs);
        return () => window.clearInterval(timer);
    }, [acting, actingNonce, attackAnim]);

    const [idleFrame, setIdleFrame] = useState(0);
    useEffect(() => {
        if (posing || sheet.idle.frames <= 1) return;
        const timer = window.setInterval(() => {
            setIdleFrame((previous) => (previous + 1) % sheet.idle.frames);
        }, sheet.idle.frameMs);
        return () => window.clearInterval(timer);
    }, [posing, sheet]);

    const spriteAnimation = posing && attackAnim ? attackAnim : sheet.idle;

    return (
        <div
            data-unit-id={character.id}
            role="button"
            tabIndex={hp <= 0 ? -1 : 0}
            aria-label={character.name}
            aria-disabled={outOfRange || undefined}
            className={[
                'combat-entity',
                side === 'enemy' ? 'combat-entity--enemy' : 'combat-entity--ally',
                active ? 'combat-entity--active' : '',
                targeted ? 'combat-entity--targeted' : '',
                inspected ? 'combat-entity--inspected' : '',
                outOfRange ? 'combat-entity--out-of-range' : '',
                hp <= 0 ? 'combat-entity--dead' : '',
            ].filter(Boolean).join(' ')}
            style={{
                left: x,
                top: y,
                zIndex: 10 + Math.round(y) + (active || targeted ? 500 : 0),
            }}
            onClick={onClick}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onClick?.();
                }
            }}
        >
            {active ? <span className="combat-cursor-arrow" aria-hidden="true" /> : null}
            {targeted ? <span className="combat-target-arrow" aria-hidden="true" /> : null}
            <StatusChips character={character} onTip={onTip} />
            <span className="combat-entity-shadow" aria-hidden="true" />
            <span className="combat-entity-bars">
                {barrier > 0 ? (
                    <Bar
                        value={barrier}
                        max={Math.max(barrier, maxHp)}
                        tone="barrier"
                        size="xs"
                        className="combat-entity-bar--sub"
                    />
                ) : null}
                <Bar
                    value={hp}
                    max={maxHp}
                    tone={side === 'enemy' ? 'enemy-hp' : 'hp'}
                    size="xs"
                    tickEvery={20}
                />
                <Bar
                    value={mana}
                    max={totalMana}
                    tone="mana"
                    size="xs"
                    className="combat-entity-bar--sub"
                />
            </span>
            <span className="combat-sprite-flip">
                <span
                    className="combat-sprite-box"
                    style={{
                        ...spriteBoxStyle(spriteAnimation, spriteBox),
                        ...spriteFrameStyle(
                            spriteAnimation,
                            posing && attackAnim ? poseFrame : idleFrame,
                            spriteScaleFor(spriteBox, spriteAnimation),
                        ),
                    }}
                />
            </span>
        </div>
    );
}

function EffectPlayer({
    animation,
    x,
    y,
    onDone,
}: {
    animation: SpriteAnimation;
    x: number;
    y: number;
    onDone: () => void;
}) {
    const [frame, setFrame] = useState(0);
    const frameRef = useRef(0);
    const doneRef = useRef(onDone);
    doneRef.current = onDone;

    useEffect(() => {
        frameRef.current = 0;
        setFrame(0);
        const timer = window.setInterval(() => {
            frameRef.current += 1;
            if (frameRef.current >= animation.frames) {
                window.clearInterval(timer);
                doneRef.current();
                return;
            }
            setFrame(frameRef.current);
        }, animation.frameMs);
        return () => window.clearInterval(timer);
    }, [animation]);

    return (
        <span
            className="combat-effect"
            style={{
                left: x,
                top: y,
                width: animation.frameWidth,
                height: animation.frameHeight,
                backgroundImage: `url(${animation.sheet})`,
                backgroundSize: `${animation.frameWidth * animation.frames}px ${animation.frameHeight}px`,
                backgroundPosition: `${-frame * animation.frameWidth}px 0`,
            }}
        />
    );
}

function CombatStatusRail({
    character,
    isEnemy,
    isTurn,
}: {
    character: Character | undefined;
    isEnemy: boolean;
    isTurn: boolean;
}) {
    const name = character ? character.name : '—';
    const level = character ? character.experience.level : 0;
    const job = character ? heldJobOf(character)?.title ?? '' : '';
    const rowLabel = character ?
        character.position === 'back' ?
            'B' :
            character.position === 'center' ?
                'C' :
                'F' :
        '';
    const hp = character ? Math.round(character.stats.hp) : 0;
    const maxHp = character ? Math.round(character.stats.totalHp) : 0;
    const mana = character ? Math.round(character.stats.mana ?? 0) : 0;
    const totalMana = character ? Math.round(character.stats.totalMana ?? 0) : 0;
    const sprite = character ? SPRITES[spriteRoleOf(character) ?? 'warrior'].idle : undefined;
    const tag = isEnemy ? '[TARGET]' : isTurn ? '[TURN]' : '[INFO]';
    const stats = character ? [
        { label: 'ATK', value: Math.round(character.getStat('attack')) },
        { label: 'DEF', value: Math.round(character.getStat('defence')) },
        { label: 'M.DEF', value: Math.round(character.getStat('magicDefence')) },
        { label: 'SPD', value: Math.round(character.getStat('speed')) },
    ] : [];
    const passives = character && !isEnemy ?
        passiveSkillIdsOf(character).map((id) => specOf(id)?.name ?? id) :
        [];

    return (
        <div className="combat-status-rail">
            <div
                className="combat-rail-avatar"
                style={sprite ? {
                    ...spriteBoxStyle(sprite, 40),
                    ...spriteFrameStyle(sprite, 0, 40 / sprite.frameWidth),
                } : undefined}
            />
            <div className="combat-rail-main">
                <div className="combat-rail-head">
                    <div className="combat-rail-title">
                        <Typography variant="label" color="text" truncate>{name}</Typography>
                        <Typography variant="caption" color={isEnemy ? 'danger' : 'gold'}>
                            {tag}
                        </Typography>
                    </div>
                    <Typography variant="caption" color="muted" truncate>
                        LV {level}{job ? ` · ${job}` : ''}{rowLabel ? ` · ${rowLabel}` : ''}
                    </Typography>
                </div>

                <div className="combat-rail-bars">
                    <div className="combat-rail-bar-row">
                        <Typography variant="caption" color="muted" className="combat-rail-bar-label">HP</Typography>
                        <Bar value={hp} max={maxHp} tone={isEnemy ? 'enemy-hp' : 'hp'} size="md" />
                        <Typography variant="caption" color="text" className="combat-rail-num">
                            {hp}/{maxHp}
                        </Typography>
                    </div>
                    <div className="combat-rail-bar-row">
                        <Typography variant="caption" color="muted" className="combat-rail-bar-label">MP</Typography>
                        <Bar value={mana} max={totalMana} tone="mana" size="md" />
                        <Typography variant="caption" color="text" className="combat-rail-num">
                            {mana}/{totalMana}
                        </Typography>
                    </div>
                </div>

                <div className="combat-rail-footer">
                    {stats.map((stat) => (
                        <Typography key={stat.label} variant="caption" color="muted">
                            {stat.label} {stat.value}
                        </Typography>
                    ))}
                    {isEnemy ? (
                        <Typography variant="caption" color="danger">Passive: ???</Typography>
                    ) : passives.length > 0 ? (
                        <Typography variant="caption" color="accent" truncate>
                            Passive: {passives.join(' · ')}
                        </Typography>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

/** Tilted FFTA2 tactical arena for small battles (<= 12 combatants) with 3-row formations. */
export function CombatArena({
    allies,
    enemies,
    activeId,
    inspectedId,
    targeting,
    pickableSide,
    reachableIds,
    selection,
    forecastEntries,
    forecastSkillName,
    focusedTargetId,
    acting,
    effects,
    hits,
    onUnitClick,
    onFocusTarget,
    onEffectDone,
    onHitDone,
}: {
    allies: readonly Character[];
    enemies: readonly Character[];
    activeId?: string;
    inspectedId?: string;
    targeting: boolean;
    pickableSide: PickableSide;
    reachableIds?: ReadonlySet<string>;
    selection: readonly string[];
    forecastEntries?: readonly ForecastTargetEntry[];
    forecastSkillName?: string;
    focusedTargetId?: string;
    acting?: { actorId: string; nonce: number } | null;
    effects: readonly BattleEffect[];
    hits: readonly FloatingHit[];
    onUnitClick: (characterId: string, side: FormationSide, pickable: boolean) => void;
    onFocusTarget?: (targetId: string) => void;
    onEffectDone: (id: string) => void;
    onHitDone: (id: number) => void;
}) {
    const arenaRef = useRef<HTMLDivElement | null>(null);
    const groundRef = useRef<HTMLDivElement | null>(null);
    const [groundBand, setGroundBand] = useState<GroundBand>(DEFAULT_GROUND_BAND);
    const [chipTip, setChipTip] = useState<{ text: string; x: number; y: number } | null>(null);

    useEffect(() => {
        setChipTip(null);
    }, [activeId]);

    // Scale-aware ground measurement: compensates for `.app-stage` CSS transform scale.
    useLayoutEffect(() => {
        const arena = arenaRef.current;
        const ground = groundRef.current;
        if (!arena || !ground) return;
        const arenaRect = arena.getBoundingClientRect();
        const groundRect = ground.getBoundingClientRect();
        const scaleY = arena.clientHeight > 0 ? arenaRect.height / arena.clientHeight : 1;
        const top = Math.max(0, (groundRect.top - arenaRect.top) / scaleY);
        const bottom = Math.min(arena.clientHeight, (groundRect.bottom - arenaRect.top) / scaleY);
        if (bottom - top < COMBAT_ARENA_GEOMETRY.minGroundSpan) return;
        setGroundBand((previous) => (
            Math.abs(previous.top - top) < 0.5 && Math.abs(previous.bottom - bottom) < 0.5 ?
                previous :
                { top, bottom }
        ));
    }, [allies.length, enemies.length]);

    const showChipTip = (payload: StatusTipPayload | null) => {
        if (!payload) {
            setChipTip(null);
            return;
        }
        const arena = arenaRef.current;
        if (!arena) return;
        const anchorRect = payload.anchor.getBoundingClientRect();
        const arenaRect = arena.getBoundingClientRect();
        const scaleX = arena.clientWidth > 0 ? arenaRect.width / arena.clientWidth : 1;
        const scaleY = arena.clientHeight > 0 ? arenaRect.height / arena.clientHeight : 1;
        setChipTip({
            text: payload.text,
            x: (anchorRect.left - arenaRect.left + anchorRect.width / 2) / scaleX,
            y: (anchorRect.top - arenaRect.top) / scaleY - 8,
        });
    };

    const placementKey = `${
        allies.map((entry) => `${entry.id}:${entry.position ?? 'front'}`).join(',')
    }|${
        enemies.map((entry) => `${entry.id}:${entry.position ?? 'front'}`).join(',')
    }`;
    const allyPlacements = useMemo(
        () => layoutByPosition(allies, 'ally', groundBand),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [placementKey, groundBand.top, groundBand.bottom],
    );
    const enemyPlacements = useMemo(
        () => layoutByPosition(enemies, 'enemy', groundBand),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [placementKey, groundBand.top, groundBand.bottom],
    );

    const allySpots: ArenaSpot[] = allies.map((character, index) => ({
        character,
        side: 'ally',
        placement: allyPlacements[index],
    }));
    const enemySpots: ArenaSpot[] = enemies.map((character, index) => ({
        character,
        side: 'enemy',
        placement: enemyPlacements[index],
    }));

    const renderSide = (side: FormationSide, spots: ArenaSpot[]) => {
        const spriteBox = spriteBoxFor(side === 'ally' ? allies.length : enemies.length);
        return spots.map(({ character, placement }) => {
            if (!placement) return null;
            const sidePickable = targeting && character.stats.hp > 0 && (
                pickableSide === 'any' ||
                (side === 'enemy' && pickableSide === 'enemy') ||
                (side === 'ally' && pickableSide === 'ally')
            );
            const outOfRange = Boolean(
                sidePickable && side === 'enemy' && reachableIds && !reachableIds.has(character.id),
            );
            const pickable = Boolean(sidePickable && !outOfRange);
            return (
                <ArenaEntity
                    key={character.id}
                    character={character}
                    side={side}
                    x={placement.x}
                    y={placement.y}
                    spriteBox={spriteBox}
                    active={character.id === activeId}
                    targeted={targeting && selection.includes(character.id)}
                    inspected={character.id === inspectedId}
                    outOfRange={outOfRange}
                    acting={acting ? character.id === acting.actorId : false}
                    actingNonce={acting?.nonce}
                    onClick={() => onUnitClick(character.id, side, pickable)}
                    onTip={showChipTip}
                />
            );
        });
    };

    const actorIndex = activeId ? allies.findIndex((entry) => entry.id === activeId) : -1;
    const actorSpot = actorIndex >= 0 ? allyPlacements[actorIndex] : undefined;

    const allCombatants = [...allies, ...enemies];
    const railSelected = selection[0] ? allCombatants.find((entry) => entry.id === selection[0]) : undefined;
    const railInspected = inspectedId ? allCombatants.find((entry) => entry.id === inspectedId) : undefined;
    const railActive = activeId ? allCombatants.find((entry) => entry.id === activeId) : undefined;
    const railCharacter = railSelected ?? railInspected ?? railActive ?? allies[0];
    const railIsEnemy = Boolean(railCharacter && enemies.some((entry) => entry.id === railCharacter.id));
    const railIsTurn = Boolean(railCharacter && railCharacter.id === activeId);

    const { centerX, centerGap, rowGap } = COMBAT_ARENA_GEOMETRY;
    const rowGuides = [
        { key: 'ally-back', label: 'B', x: centerX - (centerGap + 2 * rowGap) },
        { key: 'ally-center', label: 'C', x: centerX - (centerGap + rowGap) },
        { key: 'ally-front', label: 'F', x: centerX - centerGap },
        { key: 'enemy-front', label: 'F', x: centerX + centerGap },
        { key: 'enemy-center', label: 'C', x: centerX + (centerGap + rowGap) },
        { key: 'enemy-back', label: 'B', x: centerX + (centerGap + 2 * rowGap) },
    ];

    return (
        <div className="combat-arena" ref={arenaRef}>
            <div className="combat-backdrop-wall" />
            <div className="combat-ground" ref={groundRef}>
                <div className="combat-skirmish-line" />
            </div>
            <div className="combat-row-guides" aria-hidden="true">
                {rowGuides.map((guide) => (
                    <span
                        key={guide.key}
                        className="combat-row-tag"
                        style={{ left: guide.x }}
                    >
                        <Typography variant="caption" color="muted">{guide.label}</Typography>
                    </span>
                ))}
            </div>

            <div className="combat-sprites-layer">
                {actorSpot ? (
                    <div
                        className="combat-active-tile"
                        style={{ left: actorSpot.x, top: actorSpot.y + 16 }}
                    />
                ) : null}
                {renderSide('ally', allySpots)}
                {renderSide('enemy', enemySpots)}
            </div>

            {effects.length > 0 ? (
                <div className="combat-effects-layer">
                    {effects.map((effect) => {
                        const spot = [...allySpots, ...enemySpots]
                            .find((entry) => entry.character.id === effect.targetId);
                        if (!spot?.placement) return null;
                        return (
                            <EffectPlayer
                                key={effect.id}
                                animation={effect.animation}
                                x={spot.placement.x - effect.animation.frameWidth / 2}
                                y={spot.placement.y - effect.animation.frameHeight}
                                onDone={() => onEffectDone(effect.id)}
                            />
                        );
                    })}
                </div>
            ) : null}

            <FloatingDamageLayer hits={hits} onDone={onHitDone} />

            {forecastEntries && forecastEntries.length > 0 ? (
                <CombatForecast
                    entries={forecastEntries}
                    focusedTargetId={focusedTargetId}
                    skillName={forecastSkillName}
                    onFocusTarget={onFocusTarget}
                />
            ) : (
                <CombatStatusRail
                    character={railCharacter}
                    isEnemy={railIsEnemy}
                    isTurn={railIsTurn}
                />
            )}

            {chipTip ? (
                <div
                    className="combat-tooltip"
                    style={{ left: chipTip.x, top: chipTip.y }}
                >
                    <Typography variant="caption" color="text">{chipTip.text}</Typography>
                </div>
            ) : null}
        </div>
    );
}
