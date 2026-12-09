import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { PLACE_MISSION_BOARD_TABS } from '../../constants/missions';
import type { PlaceMissionTabId } from '../../constants/missions';
import { MissionTable } from '../../components/missions/MissionTable';
import '../../components/missions/MissionDetail.css';
import { useSession } from '../../state/session';
import { usePlaceMissionsView } from '../../state/missions';
import { useNavigation } from '../../router/NavigationProvider';

/** `/world/:placeId/missions`: the place's mission board (New / Other). Back returns to the place. */
export function PlaceMissionsScreen() {
    const { placeId: rawPlaceId = '' } = useParams();
    const session = useSession();
    const { placeId, placeName, byTab } = usePlaceMissionsView(session, rawPlaceId);
    const { navigate } = useNavigation();
    const [tab, setTab] = useState<PlaceMissionTabId>('new');

    const missions = byTab[tab];

    const backCell: ActionBarCell = {
        id: 'back',
        label: 'Back',
        icon: { icon: 'atras' },
        slot: 7,
        wide: true,
        onClick: () => navigate(placeId ? { name: 'world', placeId } : { name: 'home' }),
    };

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{placeName} · Board</Typography>
                    <Icon source={ACTION_ICONS.missions} size="s" />
                </>
            }
            bottom={<ActionBar cells={[backCell]} />}
        >
            <div className="mission-board-shell">
                <div className="mission-board-tabs">
                    {PLACE_MISSION_BOARD_TABS.map((entry) => {
                        const count = byTab[entry.id].length;
                        return (
                            <Button
                                key={entry.id}
                                height="sm"
                                label={entry.label}
                                value={count > 0 ? count : undefined}
                                selected={tab === entry.id}
                                onClick={() => setTab(entry.id)}
                            />
                        );
                    })}
                </div>
                <MissionTable
                    missions={[...missions]}
                    emptyText={tab === 'new' ? 'No new missions here.' : 'No out-of-season missions.'}
                    onSelect={(missionId) => navigate(
                        placeId ?
                            { name: 'placeMission', placeId, missionId } :
                            { name: 'mission', missionId },
                    )}
                />
                <Outlet />
            </div>
        </Layout>
    );
}
