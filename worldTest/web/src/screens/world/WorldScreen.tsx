import { Outlet, useParams } from 'react-router-dom';
import type { PlaceAction } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell, ActionBarCellWidth } from '../../components/actionBar/ActionBar';
import { ACTION_ICONS } from '../../assets/actionIcons';
import {
    WORLD_ACTION_ICON_BY_KIND,
    WORLD_FULL_BAR_MAX,
    WORLD_GLOBAL_OPTIONS,
} from '../../constants/world';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useWorldView } from '../../state/world';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';

/** One place: navbar with the name, people in the body, travel in the bar. */
export function WorldScreen() {
    const { placeId = '' } = useParams();
    const session = useSession();
    const { travel } = useSessionActions();
    const view = useWorldView(session, placeId);
    const { navigate } = useNavigation();

    if (!view) {
        throw new Error(`Unknown place: ${placeId}`);
    }

    const currentPlaceId: PlaceId | undefined = isPlaceId(view.place.id) ? view.place.id : undefined;

    const actionHandlerFor = (action: PlaceAction): (() => void) | undefined => {
        if (action.kind === 'mission_board') {
            return () => navigate({ name: 'missions' });
        }
        if (action.kind === 'shop' && currentPlaceId) {
            const shopId = action.shopId ?? action.id;
            return () => navigate({ name: 'shop', placeId: currentPlaceId, shopId });
        }
        return undefined;
    };

    const actionCells: ActionBarCell[] = view.place.actions.map((action) => {
        const iconKey = WORLD_ACTION_ICON_BY_KIND[action.kind];
        return {
            id: `action-${action.id}`,
            label: action.label,
            icon: iconKey ? ACTION_ICONS[iconKey] : action.icon ?? undefined,
            onClick: actionHandlerFor(action),
        };
    });

    const globalCells: ActionBarCell[] = WORLD_GLOBAL_OPTIONS.map((option) => ({
        id: option.id,
        label: option.label,
        sub: option.sub,
        icon: option.icon,
        onClick: () => navigate(option.route),
    }));

    const travelCells: ActionBarCell[] = view.place.connections.map((connection) => ({
        id: connection.to,
        label: connection.label,
        onClick: () => {
            const result = travel(connection.to);
            if (result.ok) {
                navigate({ name: 'world', placeId: result.placeId });
            }
        },
    }));

    const cells: ActionBarCell[] = [...actionCells, ...globalCells, ...travelCells];
    const barWidth: ActionBarCellWidth = cells.length <= WORLD_FULL_BAR_MAX ? 'full' : 'half';
    const barCells: ActionBarCell[] = cells.map((cell) => ({ ...cell, width: barWidth }));

    return (
        <Layout
            top={<Typography variant="title" truncate>{view.place.name}</Typography>}
            bottom={<ActionBar cells={barCells} size="lg" />}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s2)', padding: 'var(--s2)' }}>
                <Typography variant="body">{view.place.description}</Typography>
                {view.npcs.map((npc) => (
                    <Typography key={npc.id} variant="label">
                        {npc.character.name}
                    </Typography>
                ))}
                <Outlet />
            </div>
        </Layout>
    );
}
