import type { IconId } from '../ui/icons/Icon';

/** Maps job-change dialogue choices to their pixel sprite icon. */
export const DIALOGUE_JOB_ICONS: Readonly<Record<string, IconId>> = {
    soldier: 'espada',
    archer: 'arco',
    healer: 'vara',
};

/** Canonical dialog route segment id for active queued story messages. */
export const ACTIVE_DIALOG_ID = 'active';
