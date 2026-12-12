import { useMemo, useState } from 'react';
import { CHATS, createInitialMissions } from '@core';
import { TRANSPORT_MISSIONS } from '@core/constants/transportMissions';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { DialogueView } from '../../components/dialogue/DialogueModal';
import type { DialogueChoiceItem } from '../../components/dialogue/DialogueModal';
import { PORTRAIT_URLS } from '../../constants/portraits';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useNavigation } from '../../router/NavigationProvider';
import './DevDialogPage.css';

type DialogCategory = 'all' | 'preset' | 'chat' | 'mission' | 'travel' | 'custom';

type PreviewChoice = {
    label: string;
    disabled?: boolean;
    disabledReason?: string;
};

type PreviewLine = {
    speaker: string;
    text: string;
    portrait?: string;
    side: 'left' | 'right';
    choices?: PreviewChoice[];
};

type DevDialogEntry = {
    id: string;
    title: string;
    source: string;
    category: Exclude<DialogCategory, 'all'>;
    translucent?: boolean;
    lines: PreviewLine[];
};

const PORTRAIT_KEYS = ['', ...Object.keys(PORTRAIT_URLS)] as const;

const UI_PRESETS: readonly DevDialogEntry[] = [
    {
        id: 'preset:two_sided',
        title: 'Two-Sided Portraits (L / R)',
        source: 'UI Preset · Portraits & Animation',
        category: 'preset',
        lines: [
            {
                speaker: 'Captain',
                portrait: 'captain',
                side: 'left',
                text: 'Welcome to the camp, recruit. Watch how the portrait rises above the speech box.',
            },
            {
                speaker: 'Archer',
                portrait: 'archer',
                side: 'right',
                text: 'And when the speaker switches to the right side, the portrait anchors on the opposite edge.',
            },
            {
                speaker: 'Mage',
                portrait: 'mage',
                side: 'left',
                text: 'Each line fades in smoothly with the remaining line counter in the top-right corner.',
            },
            {
                speaker: 'Soldier',
                portrait: 'warrior',
                side: 'right',
                text: 'Tap either the speech box or the Next button below to advance.',
            },
        ],
    },
    {
        id: 'preset:choices',
        title: 'Choice Prompt & Locked Option',
        source: 'UI Preset · Branching Choices',
        category: 'preset',
        lines: [
            {
                speaker: 'Captain',
                portrait: 'captain',
                side: 'left',
                text: 'Before we march, pick how your squad will approach the bridge.',
            },
            {
                speaker: 'Captain',
                portrait: 'captain',
                side: 'left',
                text: 'Choose your approach:',
                choices: [
                    { label: 'Charge the front gate' },
                    { label: 'Flank along the river' },
                    {
                        label: 'Bribe the sentry (50 G)',
                        disabled: true,
                        disabledReason: 'Requires 50 Gold.',
                    },
                ],
            },
            {
                speaker: 'Archer',
                portrait: 'archer',
                side: 'right',
                text: 'Decision locked in — moving out!',
            },
        ],
    },
    {
        id: 'preset:translucent',
        title: 'Travel Scrim (Translucent)',
        source: 'UI Preset · Map Overlay Style',
        category: 'preset',
        translucent: true,
        lines: [
            {
                speaker: 'Caravan Guard',
                portrait: 'warrior',
                side: 'left',
                text: 'Travel mission dialogs keep a translucent backdrop so the world map stays visible behind them.',
            },
            {
                speaker: 'Roadside Merchant',
                portrait: '',
                side: 'right',
                text: 'When a speaker has no portrait assigned, the generic placeholder frame is displayed.',
            },
        ],
    },
    {
        id: 'preset:long_text',
        title: 'Long Text Wrapping',
        source: 'UI Preset · Overflow Check',
        category: 'preset',
        lines: [
            {
                speaker: 'Quartermaster of the Northern Outpost',
                portrait: 'captain',
                side: 'left',
                text:
                    'This is a longer narrative paragraph intended to verify how multi-line text ' +
                    'wraps cleanly inside the fixed 80u dialogue box without pushing the bottom ' +
                    'ActionBar out of frame.',
            },
        ],
    },
];

function buildLibrary(): DevDialogEntry[] {
    const entries: DevDialogEntry[] = [...UI_PRESETS];

    for (const chat of Object.values(CHATS)) {
        entries.push({
            id: `chat:${chat.id}`,
            title: chat.id,
            source: 'Story Chat',
            category: 'chat',
            lines: chat.lines.map((line, index) => ({
                speaker: line.speaker,
                text: line.text,
                side: index % 2 === 0 ? 'left' : 'right',
            })),
        });
    }

    for (const mission of createInitialMissions()) {
        for (const step of mission.steps) {
            if (!step.lines || step.lines.length === 0) continue;
            entries.push({
                id: `mission:${mission.id}:${step.id}`,
                title: `${mission.title} · ${step.id}`,
                source: `Mission · ${mission.title}`,
                category: 'mission',
                lines: step.lines.map((line, index) => ({
                    speaker: line.speaker,
                    text: line.text,
                    side: index % 2 === 0 ? 'left' : 'right',
                })),
            });
        }
    }

    for (const transport of TRANSPORT_MISSIONS) {
        if (!transport.dialogues) continue;
        for (const [dialogKey, lines] of Object.entries(transport.dialogues)) {
            entries.push({
                id: `travel:${transport.id}:${dialogKey}`,
                title: `${transport.title} · ${dialogKey}`,
                source: `Travel · ${transport.title}`,
                category: 'travel',
                translucent: true,
                lines: lines.map((line, index) => ({
                    speaker: line.speaker,
                    text: line.text,
                    portrait: line.portrait,
                    side: line.side ?? (index % 2 === 0 ? 'left' : 'right'),
                    choices: line.choices?.map((choice) => ({
                        label: choice.label,
                        disabledReason: choice.disabledReason,
                    })),
                })),
            });
        }
    }

    return entries;
}

const FILTER_TABS: ReadonlyArray<{ id: DialogCategory; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'preset', label: 'Presets' },
    { id: 'chat', label: 'Chats' },
    { id: 'mission', label: 'Missions' },
    { id: 'travel', label: 'Travel' },
];

type Mode = 'list' | 'edit';

/**
 * `/dev/dialog`: showcase & live playground for the shared DialogueView UI.
 * Lists UI presets, story chats, mission lines, and travel dialogs, plus a
 * quick custom line editor with live full-screen preview.
 */
export function DevDialogPage() {
    const { navigate } = useNavigation();
    const baseLibrary = useMemo(() => buildLibrary(), []);

    const [filter, setFilter] = useState<DialogCategory>('all');
    const [mode, setMode] = useState<Mode>('list');
    const [customEntries, setCustomEntries] = useState<DevDialogEntry[]>([]);
    const [draft, setDraft] = useState<DevDialogEntry | null>(null);
    const [playing, setPlaying] = useState<DevDialogEntry | null>(null);
    const [playIndex, setPlayIndex] = useState(0);
    const [lastChoiceNote, setLastChoiceNote] = useState<string | null>(null);

    const allEntries = useMemo(
        () => [...customEntries, ...baseLibrary],
        [customEntries, baseLibrary],
    );

    const visibleEntries = useMemo(() => (
        filter === 'all' ?
            allEntries :
            allEntries.filter((entry) => entry.category === filter)
    ), [allEntries, filter]);

    const startPreview = (entry: DevDialogEntry) => {
        if (entry.lines.length === 0) return;
        setPlaying(entry);
        setPlayIndex(0);
        setLastChoiceNote(null);
    };

    const stopPreview = () => {
        setPlaying(null);
        setPlayIndex(0);
    };

    const advancePreview = (pickedLabel?: string) => {
        if (!playing) return;
        if (pickedLabel) setLastChoiceNote(`Picked: "${pickedLabel}"`);
        if (playIndex + 1 < playing.lines.length) {
            setPlayIndex((current) => current + 1);
            return;
        }
        stopPreview();
    };

    const openNewDraft = () => {
        setDraft({
            id: `custom_${Date.now()}`,
            title: 'Custom Dialog',
            source: 'Custom Draft',
            category: 'custom',
            translucent: false,
            lines: [
                {
                    speaker: 'Captain',
                    portrait: 'captain',
                    side: 'left',
                    text: 'Type your line here and press Preview.',
                },
            ],
        });
        setMode('edit');
    };

    const updateDraftLine = (index: number, patch: Partial<PreviewLine>) => {
        setDraft((current) => current ? {
            ...current,
            lines: current.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)),
        } : current);
    };

    const addDraftLine = () => {
        setDraft((current) => {
            if (!current) return current;
            const prev = current.lines[current.lines.length - 1];
            return {
                ...current,
                lines: [
                    ...current.lines,
                    {
                        speaker: prev?.side === 'left' ? 'Archer' : 'Captain',
                        portrait: prev?.side === 'left' ? 'archer' : 'captain',
                        side: prev?.side === 'left' ? 'right' : 'left',
                        text: '',
                    },
                ],
            };
        });
    };

    const removeDraftLine = (index: number) => {
        setDraft((current) => current ? {
            ...current,
            lines: current.lines.filter((_, i) => i !== index),
        } : current);
    };

    const saveDraft = () => {
        if (!draft) return;
        setCustomEntries((prev) => {
            const exists = prev.some((entry) => entry.id === draft.id);
            return exists ?
                prev.map((entry) => (entry.id === draft.id ? draft : entry)) :
                [draft, ...prev];
        });
        setMode('list');
        setFilter('all');
    };

    const currentLine = playing ? playing.lines[Math.min(playIndex, playing.lines.length - 1)] : null;
    const remainingLines = playing ? Math.max(1, playing.lines.length - playIndex) : 0;

    const previewChoices: DialogueChoiceItem[] = currentLine?.choices ?
        currentLine.choices.map((choice, index) => ({
            id: `dev-choice-${index}`,
            label: choice.label,
            disabled: choice.disabled,
            disabledReason: choice.disabledReason,
            onClick: () => advancePreview(choice.label),
        })) :
        [];

    const barCells: ActionBarCell[] = mode === 'list' ? [
        {
            id: 'new-dialog',
            label: 'New Dialog',
            sub: 'Editor',
            icon: { symbol: 'add', color: 'var(--accent)' },
            accent: 'gold',
            onClick: openNewDraft,
        },
        {
            id: 'quick-preview',
            label: 'UI Preset',
            sub: 'Portraits',
            icon: { symbol: 'play_arrow', color: 'var(--gold)' },
            onClick: () => startPreview(UI_PRESETS[0]),
        },
    ] : [
        {
            id: 'add-line',
            label: '+ Line',
            sub: `${draft?.lines.length ?? 0} total`,
            icon: { symbol: 'add', color: 'var(--accent)' },
            onClick: addDraftLine,
        },
        {
            id: 'preview-draft',
            label: 'Preview',
            sub: 'Play UI',
            icon: { symbol: 'play_arrow', color: 'var(--gold)' },
            accent: 'gold',
            disabled: !draft || draft.lines.length === 0,
            onClick: () => {
                if (draft) startPreview(draft);
            },
        },
        {
            id: 'save-draft',
            label: 'Save',
            sub: 'To list',
            icon: { symbol: 'save', color: 'var(--accent)' },
            disabled: !draft || draft.lines.length === 0,
            onClick: saveDraft,
        },
    ];

    return (
        <>
            <Layout
                top={
                    <>
                        <Typography variant="title" truncate>
                            {mode === 'edit' ? 'Dialog Editor' : 'Dialog Showcase'}
                        </Typography>
                        <Icon source={{ symbol: 'forum', color: 'var(--accent)' }} size="s" />
                    </>
                }
                bottom={
                    <ActionBar
                        size="lg"
                        banner={lastChoiceNote ?? `/dev/dialog · ${visibleEntries.length} dialogs`}
                        cells={barCells}
                        back={{
                            label: 'Back',
                            onClick: () => {
                                if (mode === 'edit') {
                                    setMode('list');
                                    return;
                                }
                                navigate({ name: 'dev' });
                            },
                        }}
                    />
                }
            >
                <div className="devdlg-shell">
                    {mode === 'list' ? (
                        <>
                            <div className="devdlg-filters" role="tablist" aria-label="Dialog category">
                                {FILTER_TABS.map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={filter === tab.id}
                                        className={`devdlg-tab${filter === tab.id ? ' devdlg-tab--active' : ''}`}
                                        onClick={() => setFilter(tab.id)}
                                    >
                                        <Typography
                                            variant="caption"
                                            color={filter === tab.id ? 'gold' : 'muted'}
                                        >
                                            {tab.label}
                                        </Typography>
                                    </button>
                                ))}
                            </div>

                            <div className="devdlg-list">
                                {visibleEntries.map((entry) => (
                                    <div key={entry.id} className="devdlg-row">
                                        <button
                                            type="button"
                                            className="devdlg-row-main"
                                            onClick={() => startPreview(entry)}
                                        >
                                            <span className="devdlg-row-head">
                                                <Typography variant="subtitle" color="accent" truncate>
                                                    {entry.title}
                                                </Typography>
                                                <Typography variant="caption" color="gold" className="devdlg-count">
                                                    {entry.lines.length}L
                                                </Typography>
                                            </span>
                                            <Typography variant="caption" color="muted" truncate>
                                                {entry.source}
                                                {entry.translucent ? ' · translucent' : ''}
                                            </Typography>
                                        </button>
                                        {entry.category === 'custom' ? (
                                            <button
                                                type="button"
                                                className="devdlg-edit-btn"
                                                aria-label={`Edit ${entry.title}`}
                                                onClick={() => {
                                                    setDraft(entry);
                                                    setMode('edit');
                                                }}
                                            >
                                                <Icon source={{ symbol: 'edit', color: 'var(--accent)' }} size="s" />
                                            </button>
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : draft ? (
                        <div className="devdlg-editor">
                            <div className="devdlg-editor-meta">
                                <input
                                    className="devdlg-input"
                                    placeholder="Dialog title…"
                                    value={draft.title}
                                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                                />
                                <Button
                                    height="sm"
                                    label={draft.translucent ? 'Backdrop: Translucent' : 'Backdrop: Solid Dark'}
                                    onClick={() => setDraft({ ...draft, translucent: !draft.translucent })}
                                />
                            </div>

                            {draft.lines.map((line, index) => (
                                <div key={index} className="devdlg-line-card">
                                    <div className="devdlg-line-top">
                                        <button
                                            type="button"
                                            className="devdlg-chip"
                                            onClick={() => updateDraftLine(index, {
                                                side: line.side === 'left' ? 'right' : 'left',
                                            })}
                                        >
                                            <Typography variant="caption" color="gold">
                                                {line.side === 'left' ? 'LEFT' : 'RIGHT'}
                                            </Typography>
                                        </button>
                                        <select
                                            className="devdlg-select"
                                            aria-label="Portrait"
                                            value={line.portrait ?? ''}
                                            onChange={(event) => updateDraftLine(index, {
                                                portrait: event.target.value || undefined,
                                            })}
                                        >
                                            {PORTRAIT_KEYS.map((key) => (
                                                <option key={key || 'none'} value={key}>
                                                    {key ? `Portrait: ${key}` : 'Portrait: none'}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            className="devdlg-chip devdlg-chip--danger"
                                            aria-label="Remove line"
                                            onClick={() => removeDraftLine(index)}
                                        >
                                            <Typography variant="caption" color="danger">✕</Typography>
                                        </button>
                                    </div>
                                    <input
                                        className="devdlg-input"
                                        placeholder="Speaker name…"
                                        value={line.speaker}
                                        onChange={(event) => updateDraftLine(index, { speaker: event.target.value })}
                                    />
                                    <textarea
                                        className="devdlg-textarea"
                                        rows={2}
                                        placeholder="Dialogue line text…"
                                        value={line.text}
                                        onChange={(event) => updateDraftLine(index, { text: event.target.value })}
                                    />
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>
            </Layout>

            {playing && currentLine ? (
                <div className="devdlg-preview-host">
                    <DialogueView
                        speaker={currentLine.speaker}
                        text={currentLine.text}
                        portrait={currentLine.portrait}
                        side={currentLine.side}
                        remaining={remainingLines}
                        translucent={playing.translucent}
                        choices={previewChoices}
                        onAdvance={() => advancePreview()}
                    />
                    <button
                        type="button"
                        className="devdlg-preview-close"
                        onClick={stopPreview}
                    >
                        <Typography variant="caption" color="gold">
                            Close Preview ({playIndex + 1}/{playing.lines.length})
                        </Typography>
                    </button>
                </div>
            ) : null}
        </>
    );
}
