export const SAVE_SLOTS = [
    { id: 'slot_1', label: 'Slot 1' },
    { id: 'slot_2', label: 'Slot 2' },
    { id: 'slot_3', label: 'Slot 3' },
] as const;

export type SaveSlotId = typeof SAVE_SLOTS[number]['id'];

export const SAVE_KEY_PREFIX = 'rpg-ts-save-v1';
export const SAVE_BACKUP_SUFFIX = '.bak';
