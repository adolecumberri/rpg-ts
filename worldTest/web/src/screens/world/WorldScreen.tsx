import { Outlet, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { Navbar } from '../../components/layout/Navbar';
import { Container } from '../../components/layout/Container';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell, ActionBarCellWidth, ActionIcon } from '../../components/actionBar/ActionBar';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { Typography } from '../../ui/typography/Typography';
import { useSession } from '../../state/session';
import { useWorldView } from '../../state/world';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';
import type { AppRoute } from '../../router/routes';

/** Options every place menu shows, on top of its own actions. */
const GLOBAL_OPTIONS: { id: string; label: string; sub: string; icon: ActionIcon; route: AppRoute }[] = [
    { id: 'map', label: 'Map', sub: 'Region', icon: ACTION_ICONS.map, route: { name: 'map' } },
    { id: 'party', label: 'Party', sub: 'Squad', icon: { symbol: 'groups', color: 'var(--accent)' }, route: { name: 'team' } },
];

/** Content kinds → legacy ACTION_ICONS keys. */
const ACTION_ICON_BY_KIND: Partial<Record<string, keyof typeof ACTION_ICONS>> = {
    look_around: 'look',
    mission_board: 'missions',
    shop: 'shop',
};

/** One place: navbar with the name, people in the body, travel in the bar. */
export function WorldScreen() {
    const { placeId = '' } = useParams();
    const session = useSession();
    const view = useWorldView(session, placeId);
    const { navigate } = useNavigation();

    if (!view) {
        throw new Error(`Unknown place: ${placeId}`);
    }

    const actionCells: ActionBarCell[] = view.place.actions.map((action) => {
        const iconKey = ACTION_ICON_BY_KIND[action.kind];
        return {
            id: `action-${action.id}`,
            label: action.label,
            icon: iconKey ? ACTION_ICONS[iconKey] : action.icon ?? undefined,
            onClick: action.kind === 'mission_board' ?
                () => navigate({ name: 'missions' }) :
                undefined,
        };
    });

    const globalCells: ActionBarCell[] = GLOBAL_OPTIONS.map((option) => ({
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
            const result = session.travel(connection.to);
            if (result.ok && isPlaceId(connection.to)) {
                navigate({ name: 'world', placeId: connection.to });
            }
        },
    }));

    const cells: ActionBarCell[] = [...actionCells, ...globalCells, ...travelCells];
    // Bar behaviour: up to 4 options fill the row (full/lg); more go half/lg.
    const barWidth: ActionBarCellWidth = cells.length <= 4 ? 'full' : 'half';
    const barCells: ActionBarCell[] = cells.map((cell) => ({ ...cell, width: barWidth }));

    return (
        <Layout
            top={
                <Navbar>
                    <Typography variant="title">{view.place.name}</Typography>
                </Navbar>
            }
            bottom={<ActionBar cells={barCells} size="lg" />}
        >
            <Container>
                <Typography variant="body">{view.place.description}</Typography>
                {view.npcs.map((npc) => (
                    <Typography key={npc.id} variant="label">
                        {npc.character.name}
                    </Typography>
                ))}
                <Outlet />
            </Container>
        </Layout>
    );
}
