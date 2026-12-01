import { Layout } from '../../components/layout/Layout';
import { Navbar } from '../../components/layout/Navbar';
import { Container } from '../../components/layout/Container';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { MissionTable } from '../../components/missions/MissionTable';
import { missionToBoard, transportToBoard } from './boardMission';
import type { BoardMission } from './boardMission';
import { useSession } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import type { PlaceId } from '../../utils/places';

/** The mission board: regular and transport missions in one table. */
export function MissionsScreen() {
    const session = useSession();
    const { navigate } = useNavigation();

    const backCell: ActionBarCell = {
        id: 'back',
        label: 'Back',
        icon: { icon: 'atras' },
        slot: 7,
        onClick: () => navigate({
            name: 'world',
            placeId: session.currentPlaceId as PlaceId,
        }),
    };

    const regularMissions = session.missions.newMissions(session.currentPlaceId);
    const transportMissions = session.transportMissionsList()
        .filter((mission) => mission.originPlaceId === session.currentPlaceId);
    const missions: BoardMission[] = [
        ...regularMissions.map((mission) =>
            missionToBoard(mission, session.missions.timesCompleted(mission.id) > 0)),
        ...transportMissions.map(transportToBoard),
    ];

    return (
        <Layout
            top={
                <Navbar>
                    <Typography variant="title">Missions</Typography>
                    <Icon source={ACTION_ICONS.missions} size="s" />
                </Navbar>
            }
            bottom={<ActionBar cells={[backCell]} />}
        >
            <Container>
                <div style={{ padding: 'var(--s2)' }}>
                    <MissionTable missions={missions} />
                </div>
            </Container>
        </Layout>
    );
}
