import type { SkillSpec } from '@core';
import type { SpriteAnimation } from './sprites';
import { COMBAT_ANIMATION_TIMING } from '../constants/combat';
import autoAttack from '../../../assets/skills/auto_atttack.webp';
import pernoMagico from '../../../assets/skills/perno_magico.webp';

/** One-shot battle effect animation played over a combatant's arena spot. */
export type BattleEffect = {
    id: string;
    targetId: string;
    animation: SpriteAnimation;
};

const DEFAULT_EFFECTS: Record<'physical' | 'magical', SpriteAnimation> = {
    physical: {
        sheet: autoAttack,
        frames: 2,
        frameWidth: 25,
        frameHeight: 16,
        frameMs: COMBAT_ANIMATION_TIMING.effectFrameMs,
    },
    magical: {
        sheet: pernoMagico,
        frames: 9,
        frameWidth: 48,
        frameHeight: 48,
        frameMs: COMBAT_ANIMATION_TIMING.effectFrameMs,
    },
};

/** Effect strip for a resolved action, stretched to the skill's custom animationMs when set. */
export function effectAnimationFor(
    spec: SkillSpec | undefined,
    kind: 'physical' | 'magical',
): SpriteAnimation {
    const base = DEFAULT_EFFECTS[kind];
    if (spec?.animationMs && spec.animationMs > 0) {
        return { ...base, frameMs: spec.animationMs / base.frames };
    }
    return base;
}
