import type { CSSProperties } from 'react';
import type { Character } from '@rpg';
import { heldJobOf } from '@core';
import { COMBAT_ANIMATION_TIMING } from '../constants/combat';
import archerIdle2 from '../../../assets/characters/archer_idle_2.webp';
import mageIdle from '../../../assets/characters/mage_idle.webp';
import mageAttack from '../../../assets/characters/mage_attack.webp';
import warriorIdle2 from '../../../assets/characters/warrior_idle_2.webp';
import cowSheet from '../../../assets/characters/cow.webp';

/** One horizontal strip of animation frames. */
export type SpriteAnimation = {
    sheet: string;
    frames: number;
    frameWidth: number;
    frameHeight: number;
    frameMs: number;
    frameOffset?: number;
    sheetFrames?: number;
};

export type SpriteSet = {
    idle: SpriteAnimation;
    attack?: SpriteAnimation;
};

/** Total playback duration of a strip in milliseconds. */
export function animationMsOf(animation: SpriteAnimation): number {
    return animation.frames * animation.frameMs;
}

export const SPRITES: Record<'archer' | 'mage' | 'warrior' | 'cow', SpriteSet> = {
    archer: {
        idle: {
            sheet: archerIdle2,
            frames: 2,
            frameWidth: 64,
            frameHeight: 64,
            frameMs: COMBAT_ANIMATION_TIMING.idleFrameMs,
        },
    },
    mage: {
        idle: {
            sheet: mageIdle,
            frames: 4,
            frameWidth: 16,
            frameHeight: 16,
            frameMs: COMBAT_ANIMATION_TIMING.mageIdleFrameMs,
        },
        attack: {
            sheet: mageAttack,
            frames: 4,
            frameWidth: 16,
            frameHeight: 16,
            frameMs: COMBAT_ANIMATION_TIMING.attackFrameMs,
        },
    },
    warrior: {
        idle: {
            sheet: warriorIdle2,
            frames: 2,
            frameWidth: 64,
            frameHeight: 64,
            frameMs: COMBAT_ANIMATION_TIMING.idleFrameMs,
        },
    },
    cow: {
        idle: {
            sheet: cowSheet,
            frames: 2,
            frameOffset: 0,
            sheetFrames: 4,
            frameWidth: 64,
            frameHeight: 64,
            frameMs: COMBAT_ANIMATION_TIMING.idleFrameMs,
        },
        attack: {
            sheet: cowSheet,
            frames: 2,
            frameOffset: 2,
            sheetFrames: 4,
            frameWidth: 64,
            frameHeight: 64,
            frameMs: COMBAT_ANIMATION_TIMING.attackFrameMs,
        },
    },
};

export type SpriteRole = keyof typeof SPRITES;

/** Canonical fallback sprite role when a character has no override/species/job sprite. */
export const DEFAULT_SPRITE_ROLE: SpriteRole = 'warrior';

function isSpriteRole(value: string | undefined): value is SpriteRole {
    return value !== undefined && Object.prototype.hasOwnProperty.call(SPRITES, value);
}

const JOB_SPRITE_ROLES: Readonly<Record<string, SpriteRole>> = {
    soldier: 'warrior',
    archer: 'archer',
    healer: 'mage',
    pirate: 'warrior',
    adventurer: 'warrior',
    SOLDIER_JOB: 'warrior',
    ARCHER_JOB: 'archer',
    MAGE_JOB: 'mage',
    PIRATE_JOB: 'warrior',
    ADVENTURER_JOB: 'warrior',
};

export function spriteRoleOfJob(jobId?: string): SpriteRole | undefined {
    return jobId && Object.prototype.hasOwnProperty.call(JOB_SPRITE_ROLES, jobId) ?
        JOB_SPRITE_ROLES[jobId] :
        undefined;
}

/** Resolves the visual sprite role for a character (override -> species -> held job). */
export function spriteRoleOf(character: Character): SpriteRole | undefined {
    const override = character.portraitId;
    if (isSpriteRole(override)) {
        return override;
    }
    if (character.speciesId === 'cow') return 'cow';
    return spriteRoleOfJob(heldJobOf(character)?.id);
}

/** Always returns a valid SpriteRole using DEFAULT_SPRITE_ROLE as fallback. */
export function resolveSpriteRole(character: Character): SpriteRole {
    return spriteRoleOf(character) ?? DEFAULT_SPRITE_ROLE;
}

export function spriteScaleFor(box: number, animation: SpriteAnimation): number {
    return box / animation.frameWidth;
}

export function spriteBoxStyle(animation: SpriteAnimation | undefined, box: number): CSSProperties {
    if (!animation) return {};
    const ratio = animation.frameHeight / animation.frameWidth;
    return { width: box, height: box * ratio };
}

export function spriteFrameStyle(
    animation: SpriteAnimation,
    frame: number,
    scale = 1,
): CSSProperties {
    const frameWidth = animation.frameWidth * scale;
    const frameHeight = animation.frameHeight * scale;
    const sheetFrames = animation.sheetFrames ?? animation.frames;
    const offset = animation.frameOffset ?? 0;
    return {
        backgroundImage: `url(${animation.sheet})`,
        backgroundSize: `${sheetFrames * frameWidth}px ${frameHeight}px`,
        backgroundPosition: `${-((offset + frame) * frameWidth)}px 0`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
    };
}
