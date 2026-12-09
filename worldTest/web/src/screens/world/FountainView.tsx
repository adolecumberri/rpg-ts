import type { FallenEntry } from '../../state/world/worldView';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';

/**
 * Place sub-view: the camp fountain revives fallen allies whose bodies are at
 * the place (left here or carried in by a squad member).
 */
export function FountainView({
    candidates,
    feedback,
    onRevive,
    onBack,
}: {
    candidates: readonly FallenEntry[];
    feedback: string | null;
    onRevive: (characterId: string) => void;
    onBack: () => void;
}) {
    const cells: ActionBarCell[] = candidates.map((entry) => ({
        id: `revive-${entry.character.id}`,
        label: entry.character.name,
        sub: `Revive (${entry.daysLeft}d)`,
        icon: { symbol: 'water_drop', color: 'var(--heal)' },
        accent: 'heal',
        onClick: () => onRevive(entry.character.id),
    }));

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Fountain</Typography>
                    <Icon source={{ symbol: 'water_drop', color: 'var(--heal)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={candidates.length > 0 ? 'Choose who to revive' : 'Camp Fountain'}
                    cells={cells}
                    back={{ label: 'Back', onClick: onBack }}
                />
            }
        >
            <div className="world-subview">
                {feedback ? (
                    <div className="world-notice" role="status">
                        <Typography variant="label" color="heal">{feedback}</Typography>
                    </div>
                ) : null}
                {candidates.length === 0 ? (
                    <Typography variant="body" color="muted">
                        Clear spring water ripples quietly. No fallen allies need revival here.
                    </Typography>
                ) : (
                    <>
                        <Typography variant="subtitle" color="muted">
                            Ready to revive ({candidates.length})
                        </Typography>
                        {candidates.map((entry) => (
                            <div key={entry.character.id} className="world-subview-row">
                                <Typography variant="body" color="accent">
                                    {entry.character.name}
                                </Typography>
                                <Typography variant="caption" color="muted">
                                    {entry.daysLeft}d remaining
                                </Typography>
                            </div>
                        ))}
                    </>
                )}
            </div>
        </Layout>
    );
}
