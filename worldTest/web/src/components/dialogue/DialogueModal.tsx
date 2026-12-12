import type { DialogueChoice } from '@core';
import { resolvePortraitUrl } from '../../constants/portraits';
import { ActionBar } from '../actionBar/ActionBar';
import type { ActionBarCell } from '../actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import type { PendingBattle } from '../../state/session';
import { useDialogueView } from '../../state/dialogue';
import './DialogueModal.css';

export type DialogueChoiceItem = {
    id: string;
    label: string;
    sub?: string;
    icon?: ActionBarCell['icon'];
    disabled?: boolean;
    disabledReason?: string;
    onClick: () => void;
};

export type DialogueViewProps = {
    speaker?: string;
    text: string;
    portrait?: string;
    side?: 'left' | 'right';
    remaining?: number;
    choices?: DialogueChoiceItem[];
    onAdvance: () => void;
    /** Translucent backdrop so a live scene (e.g. world map) stays visible behind the dialog. */
    translucent?: boolean;
};

/**
 * Shared JRPG dialogue presentation component (replicated from web2's MessageBox):
 * top-edge overflowing portrait (left/right), smooth line fade-in, centered choice
 * prompt, and bottom ActionBar for choices or Next/Continue.
 */
export function DialogueView({
    speaker,
    text,
    portrait,
    side = 'left',
    remaining = 1,
    choices = [],
    onAdvance,
    translucent = false,
}: DialogueViewProps) {
    const hasChoices = choices.length > 0;
    const portraitSrc = resolvePortraitUrl(portrait);
    const sideClass = side === 'right' ? 'dialogue-box--right' : 'dialogue-box--left';

    const cells: ActionBarCell[] = hasChoices ?
        choices.map((entry) => ({
            id: entry.id,
            label: entry.label,
            sub: entry.sub,
            icon: entry.icon ?? { symbol: 'chat', color: 'var(--accent)' },
            disabled: entry.disabled,
            disabledReason: entry.disabledReason,
            width: choices.length <= 4 ? 'full' : 'half',
            onClick: entry.onClick,
        })) :
        [{
            id: 'next',
            label: 'Next',
            sub: remaining > 1 ? `${remaining} lines left` : 'Continue',
            icon: { symbol: 'chevron_right', color: 'var(--accent)' },
            width: 'full',
            onClick: onAdvance,
        }];

    return (
        <div
            className={`dialogue-overlay${translucent ? ' dialogue-overlay--translucent' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={speaker ?? 'Dialogue'}
        >
            <div className={`dialogue-stage${translucent ? ' dialogue-stage--translucent' : ''}`}>
                {hasChoices ? (
                    <div key={`choice-${speaker ?? ''}-${text}`} className="dialogue-prompt dialogue-line-in">
                        {speaker ? (
                            <Typography variant="title" color="accent" className="dialogue-prompt-speaker">
                                {speaker}
                            </Typography>
                        ) : null}
                        <Typography variant="body" color="text" className="dialogue-prompt-text">
                            {text}
                        </Typography>
                    </div>
                ) : (
                    <div key={`line-${speaker ?? ''}-${text}`} className="dialogue-line-in">
                        <div
                            className={`dialogue-box ${sideClass}`}
                            role="button"
                            tabIndex={0}
                            aria-label="Next line"
                            onClick={onAdvance}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    onAdvance();
                                }
                            }}
                        >
                            {portraitSrc ? (
                                <img className="dialogue-portrait" src={portraitSrc} alt={speaker ?? ''} />
                            ) : (
                                <div className="dialogue-portrait dialogue-portrait--empty" aria-hidden="true">
                                    <Icon source={{ symbol: 'person', color: 'var(--accent)' }} size="l" />
                                </div>
                            )}
                            <div className="dialogue-body">
                                <div className="dialogue-head">
                                    <Typography variant="subtitle" color="accent" truncate className="dialogue-speaker">
                                        {speaker ?? ''}
                                    </Typography>
                                    <span className="dialogue-meta">
                                        {remaining > 1 ? (
                                            <Typography variant="caption" color="muted">{remaining}</Typography>
                                        ) : null}
                                        <Icon source={{ symbol: 'chevron_right', color: 'var(--accent)' }} size="s" />
                                    </span>
                                </div>
                                <Typography variant="body" color="text" className="dialogue-text">
                                    {text}
                                </Typography>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            <div className="dialogue-bar">
                <ActionBar cells={cells} size="lg" />
            </div>
        </div>
    );
}

/**
 * Global story dialogue overlay. Projects the head of session.messages,
 * applies choice effects, and hands queued battles or completion back
 * to the caller (router).
 */
export function DialogueModal({
    onBattle,
    onDone,
}: {
    onBattle?: (battle: PendingBattle) => void;
    onDone?: () => void;
}) {
    const session = useSession();
    const { advanceDialogue, chooseDialogue } = useSessionActions();
    const { line, remaining, choices } = useDialogueView(session);

    if (!line) return null;

    const settle = (hasMore: boolean, pendingBattle: PendingBattle | null) => {
        if (hasMore) return;
        if (pendingBattle) {
            onBattle?.(pendingBattle);
            return;
        }
        onDone?.();
    };

    const handleAdvance = () => {
        const result = advanceDialogue();
        settle(result.hasMore, result.pendingBattle);
    };

    const handleChoose = (choice: DialogueChoice) => {
        const result = chooseDialogue(choice);
        settle(result.hasMore, result.pendingBattle);
    };

    const choiceItems: DialogueChoiceItem[] = choices.map((entry) => ({
        id: `choice-${entry.index}`,
        label: entry.choice.label,
        icon: entry.iconId ? { icon: entry.iconId } : { symbol: 'chat', color: 'var(--accent)' },
        disabled: entry.disabled,
        disabledReason: entry.disabledReason,
        onClick: () => handleChoose(entry.choice),
    }));

    return (
        <DialogueView
            speaker={line.speaker}
            text={line.text}
            portrait={line.portrait}
            side={line.side}
            remaining={remaining}
            choices={choiceItems}
            onAdvance={handleAdvance}
        />
    );
}
