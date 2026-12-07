import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { MissionTable } from '../../components/missions/MissionTable';
import { useSession } from '../../state/session';
import { useMissionsView } from '../../state/missions';
import { useNavigation } from '../../router/NavigationProvider';

/** The mission board: regular and transport missions in one table. */
export function MissionsScreen() {
    const session = useSession();
    const { placeId, missions } = useMissionsView(session);
    const { navigate } = useNavigation();

    const backCell: ActionBarCell = {
        id: 'back',
        label: 'Back',
        icon: { icon: 'atras' },
        slot: 7,
        onClick: () => navigate(placeId ? { name: 'world', placeId } : { name: 'home' }),
    };

    return (
        <Layout
            top={
                <>
                    <Typography variant="title">Missions</Typography>
                    <Icon source={ACTION_ICONS.missions} size="s" />
                </>
            }
            bottom={<ActionBar cells={[backCell]} />}
        >
            <div style={{ padding: 'var(--s2)' }}>
                <MissionTable
                    missions={missions}
                    onSelect={(missionId) => navigate({ name: 'mission', missionId })}
                />
                <Outlet />
            </div>
        </Layout>
    );
}
