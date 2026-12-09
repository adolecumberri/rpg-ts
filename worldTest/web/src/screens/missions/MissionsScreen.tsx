import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { MissionTable } from '../../components/missions/MissionTable';
import '../../components/missions/MissionDetail.css';
import { useSession } from '../../state/session';
import { usePlayerMissionsView } from '../../state/missions';
import { useNavigation } from '../../router/NavigationProvider';

/** `/missions`: the player's accepted missions (regular + transport). Back returns to /team. */
export function MissionsScreen() {
    const session = useSession();
    const { missions } = usePlayerMissionsView(session);
    const { navigate } = useNavigation();

    const backCell: ActionBarCell = {
        id: 'back',
        label: 'Back',
        icon: { icon: 'atras' },
        slot: 7,
        wide: true,
        onClick: () => navigate({ name: 'team' }),
    };

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Accepted Missions</Typography>
                    <Icon source={ACTION_ICONS.missions} size="s" />
                </>
            }
            bottom={<ActionBar cells={[backCell]} />}
        >
            <div className="mission-board-shell">
                <MissionTable
                    missions={[...missions]}
                    emptyText="No accepted missions yet."
                    onSelect={(missionId) => navigate({ name: 'mission', missionId })}
                />
                <Outlet />
            </div>
        </Layout>
    );
}
