export const PLACE_MISSION_BOARD_TABS = [
    { id: 'new', label: 'New' },
    { id: 'other', label: 'Other' },
] as const;

export type PlaceMissionTabId = typeof PLACE_MISSION_BOARD_TABS[number]['id'];

/** Max characters per wrapped line in mission descriptions. */
export const MISSION_DESCRIPTION_COLS = 50;

/** Above this member count, render a compact icon + xN counter. */
export const MISSION_MEMBER_ICON_LIMIT = 6;
