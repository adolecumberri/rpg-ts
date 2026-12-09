import { useState } from 'react';
import type { Character } from '@rpg';
import type { FallenEntry } from '../../state/world/worldView';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';

/**
 * Place sub-view: inspect fallen allies left at the current place and pick a
 * living squad member to carry their corpse back to the fountain.
 */
export function LookAroundView({
    placeName,
    corpses,
    livingParty,
    feedback,
    onPickUp,
    onBack,
}: {
    placeName: string;
    corpses: readonly FallenEntry[];
    livingParty: readonly Character[];
    feedback: string | null;
    onPickUp: (characterId: string, carrierId: string) => void;
    onBack: () => void;
}) {
    const [selectedCorpseId, setSelectedCorpseId] = useState<string | null>(null);
    const activeCorpse = corpses.find((entry) => entry.character.id === selectedCorpseId) ?? null;

    const cells: ActionBarCell[] = activeCorpse ?
        livingParty.map((carrier) => ({
            id: `carrier-${carrier.id}`,
            label: carrier.name,
            sub: 'Carry',
            icon: { symbol: 'person', color: 'var(--accent)' },
            onClick: () => {
                onPickUp(activeCorpse.character.id, carrier.id);
                setSelectedCorpseId(null);
            },
        })) :
        corpses.map((entry) => ({
            id: `corpse-${entry.character.id}`,
            label: entry.character.name,
            sub: `${entry.daysLeft}d left`,
            icon: { symbol: 'person_off', color: 'var(--danger)' },
            disabled: livingParty.length === 0,
            disabledReason: 'No living party member can carry them.',
            onClick: () => setSelectedCorpseId(entry.character.id),
        }));

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Look around</Typography>
                    <Icon source={ACTION_ICONS.look} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner={activeCorpse ? `Who carries ${activeCorpse.character.name}?` : placeName}
                    cells={cells}
                    back={{
                        label: 'Back',
                        onClick: activeCorpse ? () => setSelectedCorpseId(null) : onBack,
                    }}
                />
            }
        >
            <div className="world-subview">
                {feedback ? (
                    <div className="world-notice" role="status">
                        <Typography variant="label" color="accent">{feedback}</Typography>
                    </div>
                ) : null}
                {corpses.length === 0 ? (
                    <Typography variant="body" color="muted">
                        Nothing left behind here.
                    </Typography>
                ) : (
                    <>
                        <Typography variant="subtitle" color="muted">
                            Fallen allies ({corpses.length})
                        </Typography>
                        {corpses.map((entry) => (
                            <div key={entry.character.id} className="world-subview-row">
                                <Typography variant="body" color="accent">
                                    {entry.character.name}
                                </Typography>
                                <Typography variant="caption" color="danger">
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
