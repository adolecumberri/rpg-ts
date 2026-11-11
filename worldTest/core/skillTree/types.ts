import type { Character } from '../../../src';

/** The shape of the tree a condition may inspect without importing it. */
export type SkillTreeView = {
    isLearned(nodeId: string): boolean;
};

/** The session capabilities a condition may use. */
export type UnlockSession = {
    team: {
        inventory: {
            getItemSlotByItemId(itemId: string): { totalQuantity: number } | undefined;
        };
    };
    isFlagUnlocked(flag: string): boolean;
};

export type UnlockContext = {
    character: Character;
    session: UnlockSession;
    tree: SkillTreeView;
};

export interface UnlockCondition {
    readonly id: string;
    // Human-readable description shown in the UI.
    describe(): string;
    isMet(context: UnlockContext): boolean;
}
