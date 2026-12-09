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

    const hasChoices = choices.length > 0;
    const portraitSrc = resolvePortraitUrl(line.portrait);
    const sideClass = line.side === 'right' ? 'dialogue-box--right' : 'dialogue-box--left';

    const cells: ActionBarCell[] = hasChoices ?
        choices.map((entry) => ({
            id: `choice-${entry.index}`,
            label: entry.choice.label,
            icon: entry.iconId ? { icon: entry.iconId } : { symbol: 'chat', color: 'var(--accent)' },
            disabled: entry.disabled,
            disabledReason: entry.disabledReason,
            width: choices.length <= 4 ? 'full' : 'half',
            onClick: () => handleChoose(entry.choice),
        })) :
        [{
            id: 'next',
            label: 'Next',
            sub: remaining > 1 ? `${remaining} lines left` : 'Continue',
            icon: { symbol: 'chevron_right', color: 'var(--accent)' },
            width: 'full',
            onClick: handleAdvance,
        }];

    return (
        <div className="dialogue-overlay" role="dialog" aria-modal="true" aria-label={line.speaker ?? 'Dialogue'}>
            <div className="dialogue-stage">
                {hasChoices ? (
                    <div className="dialogue-prompt">
                        {line.speaker ? (
                            <Typography variant="subtitle" color="accent">{line.speaker}</Typography>
                        ) : null}
                        <Typography variant="body" color="text">{line.text}</Typography>
                    </div>
                ) : (
                    <div
                        className={`dialogue-box ${sideClass}`}
                        role="button"
                        tabIndex={0}
                        aria-label="Next line"
                        onClick={handleAdvance}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                handleAdvance();
                            }
                        }}
                    >
                        {portraitSrc ? (
                            <img className="dialogue-portrait" src={portraitSrc} alt={line.speaker ?? ''} />
                        ) : (
                            <div className="dialogue-portrait dialogue-portrait--empty" aria-hidden="true">
                                <Icon source={{ symbol: 'person', color: 'var(--muted)' }} size="l" />
                            </div>
                        )}
                        <div className="dialogue-body">
                            <div className="dialogue-head">
                                <Typography variant="subtitle" color="accent" truncate>
                                    {line.speaker ?? ''}
                                </Typography>
                                <span className="dialogue-meta">
                                    {remaining > 1 ? (
                                        <Typography variant="caption" color="muted">{remaining}</Typography>
                                    ) : null}
                                    <Icon source={{ symbol: 'chevron_right', color: 'var(--accent)' }} size="s" />
                                </span>
                            </div>
                            <Typography variant="body" color="text">{line.text}</Typography>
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
