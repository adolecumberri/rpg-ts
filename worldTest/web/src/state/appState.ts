import type {
    CharacterId,
    CombatId,
    DialogId,
    MissionId,
    PlaceId,
    ShopId,
} from '../router/routes';

/** The base screen the app is on. The router derives its canonical route from this. */
export type AppScreen =
    | { kind: 'world'; placeId: PlaceId }
    | { kind: 'combat'; combatId: CombatId }
    | { kind: 'travel' };

/** What the app state knows how to resolve. One function per resource. */
export type AppState = {
    screen?: AppScreen;
    has: {
        place(placeId: PlaceId): boolean;
        missionBoard(placeId: PlaceId): boolean;
        shop(placeId: PlaceId, shopId: ShopId): boolean;
        combat(combatId: CombatId): boolean;
        character(characterId: CharacterId): boolean;
        mission(missionId: MissionId): boolean;
        dialog(dialogId: DialogId): boolean;
    };
};

const none = () => false;

/** State used while the real session state is not wired yet. */
export const EMPTY_APP_STATE: AppState = {
    has: {
        place: none,
        missionBoard: none,
        shop: none,
        combat: none,
        character: none,
        mission: none,
        dialog: none,
    },
};
