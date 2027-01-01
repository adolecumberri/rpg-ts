import { useMemo, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { SAVE_SLOTS } from '../../constants/save';
import type { SaveSlotId } from '../../constants/save';
import { listSaveSlots } from '../../state/save';
import { useSession, useSessionActions, useSessionRevision } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import { SHOW_DEV_TOOLS } from '../../router/flags';
import './SettingsScreen.css';

function formatSavedTime(iso?: string): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/** `/settings`: session overview + Save / Load / Delete slots and New Game reset. */
export function SettingsScreen() {
    const session = useSession();
    const revision = useSessionRevision();
    const { saveToSlot, loadFromSlot, deleteSlot, resetSession } = useSessionActions();
    const { navigate } = useNavigation();

    const [selectedSlotId, setSelectedSlotId] = useState<SaveSlotId>(SAVE_SLOTS[0].id);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [confirmAction, setConfirmAction] = useState<'delete' | 'reset' | null>(null);

    const slots = useMemo(
        () => listSaveSlots(),
        // Re-read storage summaries whenever session/save actions bump revision.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [revision],
    );
    const selectedSlot = slots.find((slot) => slot.id === selectedSlotId) ?? slots[0];

    const handleSave = () => {
        const result = saveToSlot(selectedSlot.id);
        setFeedback(`${selectedSlot.label}: ${result.message}`);
    };

    const handleLoad = () => {
        const result = loadFromSlot(selectedSlot.id);
        setFeedback(result.message);
        if (result.ok) {
            navigate(result.placeId ? { name: 'world', placeId: result.placeId } : { name: 'home' });
        }
    };

    const handleConfirmDelete = () => {
        const ok = deleteSlot(selectedSlot.id);
        setConfirmAction(null);
        setFeedback(ok ? `${selectedSlot.label} cleared.` : 'Could not clear slot.');
    };

    const handleConfirmReset = () => {
        const startPlace = resetSession();
        setConfirmAction(null);
        navigate(startPlace ? { name: 'world', placeId: startPlace } : { name: 'home' });
    };

    const cells: ActionBarCell[] = [
        {
            id: 'save',
            label: 'Save',
            sub: selectedSlot.label,
            icon: { symbol: 'save', color: 'var(--gold)' },
            accent: 'gold',
            onClick: handleSave,
        },
        {
            id: 'load',
            label: 'Load',
            sub: selectedSlot.empty ? 'Empty' : selectedSlot.placeName ?? selectedSlot.label,
            icon: { symbol: 'folder_open', color: 'var(--accent)' },
            disabled: selectedSlot.empty || Boolean(selectedSlot.corruptReason),
            disabledReason: selectedSlot.corruptReason ?? 'This slot is empty.',
            onClick: handleLoad,
        },
        {
            id: 'delete-save',
            label: 'Delete',
            sub: selectedSlot.label,
            icon: { symbol: 'delete', color: 'var(--danger)' },
            accent: 'danger',
            disabled: selectedSlot.empty,
            disabledReason: 'This slot is already empty.',
            onClick: () => setConfirmAction('delete'),
        },
        {
            id: 'new-game',
            label: 'New Game',
            sub: 'Reset',
            icon: { symbol: 'restart_alt', color: 'var(--danger)' },
            accent: 'danger',
            onClick: () => setConfirmAction('reset'),
        },
    ];

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Settings</Typography>
                    <Icon source={{ symbol: 'settings', color: 'var(--accent)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={cells}
                    back={{ label: 'Back', onClick: () => navigate({ name: 'team' }) }}
                />
            }
        >
            <div className="settings-shell">
                <div className="settings-panel">
                    <Typography variant="caption" color="muted">CURRENT SESSION</Typography>
                    <div className="settings-row">
                        <Typography variant="body" color="accent" truncate>
                            {session.currentPlace.name}
                        </Typography>
                        <Typography variant="value" color="gold">{session.team.gold} G</Typography>
                    </div>
                    <div className="settings-row">
                        <Typography variant="caption" color="muted">
                            Day {session.calendar.totalDays()}
                        </Typography>
                        <Typography variant="caption" color="muted">
                            Squad: {session.roster.activeCharacters().length}
                        </Typography>
                    </div>
                </div>

                {feedback ? (
                    <div className="settings-notice" role="status">
                        <Typography variant="label" color="accent">{feedback}</Typography>
                    </div>
                ) : null}

                <div className="settings-panel">
                    <Typography variant="caption" color="muted">SAVE SLOTS</Typography>
                    {slots.map((slot) => (
                        <button
                            key={slot.id}
                            type="button"
                            className={`settings-slot${slot.id === selectedSlot.id ? ' settings-slot--selected' : ''}`}
                            onClick={() => {
                                setSelectedSlotId(slot.id);
                                setFeedback(null);
                            }}
                        >
                            <div className="settings-row">
                                <Typography variant="subtitle" color="accent">{slot.label}</Typography>
                                {slot.savedAt ? (
                                    <Typography variant="caption" color="muted">
                                        {formatSavedTime(slot.savedAt)}
                                    </Typography>
                                ) : null}
                            </div>
                            {slot.empty ? (
                                <Typography variant="caption" color="muted">Empty slot</Typography>
                            ) : slot.corruptReason ? (
                                <Typography variant="caption" color="danger">
                                    Corrupt: {slot.corruptReason}
                                </Typography>
                            ) : (
                                <>
                                    <div className="settings-row">
                                        <Typography variant="label" color="text" truncate>
                                            {slot.placeName}
                                        </Typography>
                                        <Typography variant="value" color="gold">{slot.gold} G</Typography>
                                    </div>
                                    <Typography variant="caption" color="muted">
                                        Day {slot.day} · Squad {slot.partyCount}
                                    </Typography>
                                </>
                            )}
                        </button>
                    ))}
                </div>

                {SHOW_DEV_TOOLS ? (
                    <div className="settings-panel">
                        <Typography variant="caption" color="muted">DEV TOOLS</Typography>
                        <Button
                            height="sm"
                            label="Dev Hub (/dev)"
                            sublabel="All dev tools & UI showcases"
                            iconNode={<Icon source={{ symbol: 'terminal', color: 'var(--gold)' }} size="s" />}
                            onClick={() => navigate({ name: 'dev' })}
                        />
                        <Button
                            height="sm"
                            label="Effort Missions Sandbox"
                            sublabel="Pursuit · Heavy Lift · Arcane · 100 ticks"
                            iconNode={<Icon source={{ symbol: 'sprint', color: 'var(--gold)' }} size="s" />}
                            onClick={() => navigate({ name: 'devEffort' })}
                        />
                        <Button
                            height="sm"
                            label="Dialog Showcase"
                            sublabel="Presets · Story · Missions · Travel"
                            iconNode={<Icon source={{ symbol: 'forum', color: 'var(--accent)' }} size="s" />}
                            onClick={() => navigate({ name: 'devDialog' })}
                        />
                        <Button
                            height="sm"
                            label="Battleground Sandbox"
                            sublabel="Stats · Growth · AI Simulator"
                            iconNode={<Icon source={{ symbol: 'science', color: 'var(--gold)' }} size="s" />}
                            onClick={() => navigate({ name: 'devBattleground' })}
                        />
                        <Button
                            height="sm"
                            label="Marble Bags Inspector"
                            sublabel="Common · Rare · Very Rare · Unique"
                            iconNode={<Icon source={{ symbol: 'casino', color: 'var(--gold)' }} size="s" />}
                            onClick={() => navigate({ name: 'devBags' })}
                        />
                    </div>
                ) : null}
            </div>

            {confirmAction ? (
                <div className="settings-modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm">
                    <div className="settings-modal">
                        <Typography variant="title" color="danger">
                            {confirmAction === 'delete' ? `Clear ${selectedSlot.label}?` : 'Start New Game?'}
                        </Typography>
                        <Typography variant="body" color="text">
                            {confirmAction === 'delete' ?
                                'This removes the saved snapshot from this slot.' :
                                'Unsaved progress in the current session will be lost.'}
                        </Typography>
                        <Button
                            label={confirmAction === 'delete' ? 'Delete Save' : 'Reset Game'}
                            height="md"
                            accent="danger"
                            onClick={confirmAction === 'delete' ? handleConfirmDelete : handleConfirmReset}
                        />
                        <Button label="Cancel" height="sm" onClick={() => setConfirmAction(null)} />
                    </div>
                </div>
            ) : null}
        </Layout>
    );
}
