import { useMemo } from 'react';
import type { DialogueChoice, MessageLine, WorldSession } from '@core';
import { DIALOGUE_JOB_ICONS } from '../../constants/dialogue';
import type { IconId } from '../../ui/icons/Icon';
import { useSessionRevision } from '../session';

export type ResolvedDialogueChoice = {
    choice: DialogueChoice;
    index: number;
    iconId?: IconId;
    disabled: boolean;
    disabledReason?: string;
};

export type DialogueView = {
    line: MessageLine | undefined;
    remaining: number;
    choices: readonly ResolvedDialogueChoice[];
};

function choiceIconIdOf(choice: DialogueChoice): IconId | undefined {
    for (const effect of choice.effects) {
        if (effect.kind !== 'setJob') continue;
        const iconId = DIALOGUE_JOB_ICONS[effect.jobId];
        if (iconId) return iconId;
    }
    return undefined;
}

/** Projects the head of session.messages and resolves choice gates. */
export function dialogueViewOf(session: WorldSession): DialogueView {
    const line = session.messages.peek();
    const remaining = session.messages.remaining();
    const choices: ResolvedDialogueChoice[] = (line?.choices ?? []).map((choice, index) => {
        const disabled = choice.requires ? !session.conditionHolds(choice.requires) : false;
        return {
            choice,
            index,
            iconId: choiceIconIdOf(choice),
            disabled,
            disabledReason: disabled ? (choice.disabledReason ?? 'Requirement not met.') : undefined,
        };
    });
    return { line, remaining, choices };
}

/** Reactive read model for the active dialogue queue. */
export function useDialogueView(session: WorldSession): DialogueView {
    const revision = useSessionRevision();
    return useMemo(
        () => dialogueViewOf(session),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, revision],
    );
}
