import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { MissionDetailCard } from '../../components/missions/MissionDetailCard';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { MISSION_MEMBER_ICON_LIMIT } from '../../constants/missions';
import { useSession, useSessionActions } from '../../state/session';
import { useMissionDetailView } from '../../state/missions';
import type { RegularMissionDetailView } from '../../state/missions';
import { useNavigation } from '../../router/NavigationProvider';
import type { AppRoute } from '../../router/routes';
import { isPlaceId } from '../../utils/places';
import { TransportMissionDetail } from './TransportMissionDetail';

function RegularMissionDetail({
    view,
    backRoute,
}: {
    view: RegularMissionDetailView;
    backRoute: AppRoute;
}) {
    const { acceptMission, cancelMission, startMissionBattle, openBattle } = useSessionActions();
    const { navigate } = useNavigation();
    const [feedback, setFeedback] = useState<string | null>(null);

    const { mission } = view;

    const handleAccept = () => {
        const result = acceptMission(mission.id);
        setFeedback(result.message);
        if (result.ok) {
            navigate(backRoute);
        }
    };

    const handleCancel = () => {
        const ok = cancelMission(mission.id);
        setFeedback(ok ? 'Mission cancelled.' : 'Could not cancel this mission.');
        if (ok) {
            navigate(backRoute);
        }
    };

    const handleFight = () => {
        const result = startMissionBattle(mission.id);
        if (result.pendingBattle) {
            openBattle(result.pendingBattle);
            navigate({ name: 'combat', combatId: result.pendingBattle.fightId });
        }
    };

    const cells: ActionBarCell[] = [];
    if (view.battleReadyHere) {
        cells.push({
            id: 'fight',
            label: 'Start fight',
            sub: mission.title,
            icon: { symbol: 'swords', color: 'var(--danger)' },
            accent: 'danger',
            slot: 1,
            wide: true,
            onClick: handleFight,
        });
    }

    if (view.owned) {
        cells.push({
            id: 'cancel',
            label: 'Cancel',
            icon: { symbol: 'close', color: 'var(--accent)' },
            accent: 'danger',
            slot: 3,
            wide: true,
            disabled: !view.cancelable,
            disabledReason: 'This mission cannot be cancelled.',
            onClick: handleCancel,
        });
    } else {
        cells.push({
            id: 'accept',
            label: 'Accept',
            icon: { symbol: 'check', color: 'var(--accent)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: view.acceptGate !== undefined && !view.acceptGate.ok,
            disabledReason: view.acceptGate && !view.acceptGate.ok ? view.acceptGate.reason : undefined,
            onClick: handleAccept,
        });
    }

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{mission.title}</Typography>
                    <Icon source={ACTION_ICONS.missions} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    cells={cells}
                    back={{ label: 'Back', wide: true, onClick: () => navigate(backRoute) }}
                />
            }
        >
            <div className="mission-detail-shell">
                {feedback ? (
                    <div className="mission-notice" role="status">
                        <Typography variant="label" color="accent">{feedback}</Typography>
                    </div>
                ) : null}

                <MissionDetailCard title={mission.title} tag={view.owned ? 'ACTIVE' : undefined}>
                    <div className="mission-detail-desc">
                        {view.descriptionParagraphs.map((paragraph, index) => (
                            <Typography
                                key={index}
                                variant="body"
                                as="p"
                                color="text"
                                className="mission-detail-paragraph"
                            >
                                {paragraph}
                            </Typography>
                        ))}
                    </div>

                    <div className="mission-detail-grid">
                        <div className="mission-detail-section">
                            <Typography variant="caption" color="muted">REQUIRED ITEMS</Typography>
                            {view.requiredItems.length === 0 ? (
                                <Typography variant="label" color="muted">—</Typography>
                            ) : (
                                view.requiredItems.map((entry) => (
                                    <Typography key={entry.itemId} variant="label" color="text">
                                        {entry.quantity}× {entry.name}
                                    </Typography>
                                ))
                            )}
                        </div>

                        <div className="mission-detail-section">
                            <Typography variant="caption" color="muted">REWARD</Typography>
                            {view.rewards.map((entry) => (
                                <Typography key={entry.itemId} variant="label" color="text">
                                    {entry.quantity}× {entry.name}
                                </Typography>
                            ))}
                            {view.rewardGold > 0 ? (
                                <Typography variant="value" color="gold">+{view.rewardGold} G</Typography>
                            ) : null}
                            {view.rewards.length === 0 && view.rewardGold === 0 ? (
                                <Typography variant="label" color="muted">—</Typography>
                            ) : null}
                        </div>
                    </div>

                    <div className="mission-detail-section">
                        <Typography variant="caption" color="muted">NOTES</Typography>
                        <Typography variant="caption" color="text" className="mission-detail-note">
                            {view.expeditionMembers > 0 ?
                                `Expedition of up to ${view.expeditionMembers} characters.` :
                                'Cannot send an expedition.'}
                        </Typography>
                        <Typography variant="caption" color="muted" className="mission-detail-note">
                            {view.cancelable ?
                                'You can cancel this mission.' :
                                'This mission cannot be cancelled.'}
                        </Typography>
                        {view.outOfSeasonName ? (
                            <Typography variant="caption" color="danger" className="mission-detail-note">
                                Only available in {view.outOfSeasonName}.
                            </Typography>
                        ) : null}
                    </div>

                    <div className="mission-detail-section">
                        <Typography variant="caption" color="muted">PLACE</Typography>
                        <div className="mission-detail-place-row">
                            <Typography variant="label" color="accent">{view.placeName}</Typography>
                            <span className="mission-members">
                                {view.expeditionMembers > MISSION_MEMBER_ICON_LIMIT ? (
                                    <>
                                        <Icon source={{ symbol: 'person', color: 'var(--accent)' }} size="s" />
                                        <Typography variant="caption" color="accent">
                                            ×{view.expeditionMembers}
                                        </Typography>
                                    </>
                                ) : (
                                    Array.from({ length: view.expeditionMembers }, (_entry, index) => (
                                        <Icon
                                            key={index}
                                            source={{ symbol: 'person', color: 'var(--accent)' }}
                                            size="s"
                                        />
                                    ))
                                )}
                            </span>
                        </div>
                    </div>
                </MissionDetailCard>

                <Outlet />
            </div>
        </Layout>
    );
}

/** Route `/missions/:missionId` or `/world/:placeId/missions/:missionId`. */
export function MissionDetailScreen() {
    const { missionId = '', placeId } = useParams();
    const session = useSession();
    const view = useMissionDetailView(session, missionId);
    const { navigate } = useNavigation();

    const backRoute: AppRoute = placeId && isPlaceId(placeId) ?
        { name: 'placeMissions', placeId } :
        { name: 'missions' };

    if (!view) {
        return (
            <Layout
                top={<Typography variant="title">Mission</Typography>}
                bottom={
                    <ActionBar
                        size="lg"
                        cells={[]}
                        back={{ label: 'Back', wide: true, onClick: () => navigate(backRoute) }}
                    />
                }
            >
                <div className="mission-detail-shell">
                    <Typography variant="body" color="muted">
                        Mission not found: {missionId}
                    </Typography>
                </div>
            </Layout>
        );
    }

    if (view.kind === 'transport') {
        return <TransportMissionDetail view={view} backRoute={backRoute} />;
    }

    return <RegularMissionDetail view={view} backRoute={backRoute} />;
}
