import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { MissionDetailCard } from '../../components/missions/MissionDetailCard';
import { TransportPartyPickerView } from '../../components/missions/TransportPartyPickerView';
import { Icon } from '../../ui/icons/Icon';
import { useToast } from '../../ui/toast';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import type { TransportMissionDetailView } from '../../state/missions';
import { useSessionActions } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import type { AppRoute } from '../../router/routes';

/**
 * Transport / escort mission briefing screen:
 * accept -> choose temporary party (full FFT-style view) -> depart into locked world-map travel.
 */
export function TransportMissionDetail({
    view,
    backRoute,
}: {
    view: TransportMissionDetailView;
    backRoute: AppRoute;
}) {
    const { acceptTransportMission, enterTransportMissionHere } = useSessionActions();
    const { navigate } = useNavigation();
    const { showToast } = useToast();

    const [pickingParty, setPickingParty] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    const { mission, instance, activeRun } = view;

    useEffect(() => {
        if (activeRun) {
            navigate({ name: 'map' }, { replace: true });
        }
    }, [activeRun, navigate]);

    const openPartyPicker = () => {
        const defaults = view.teamMembers.slice(0, view.playerSlots).map((character) => character.id);
        setSelectedIds(defaults);
        setPickingParty(true);
    };

    const toggleMember = (id: string) => {
        if (selectedIds.includes(id)) {
            setSelectedIds((current) => current.filter((entry) => entry !== id));
            return;
        }
        if (selectedIds.length >= view.playerSlots) {
            showToast(`Max ${view.playerSlots} heroes for this run.`, { tone: 'accent' });
            return;
        }
        setSelectedIds((current) => [...current, id]);
    };

    const handleAccept = () => {
        const result = acceptTransportMission(mission.id);
        showToast(result.message, { tone: result.ok ? 'gold' : 'danger' });
    };

    const handleConfirmEnter = () => {
        const started = enterTransportMissionHere(selectedIds);
        setPickingParty(false);
        if (started) {
            navigate({ name: 'map' }, { replace: true });
            return;
        }
        showToast('Could not enter this mission here.', { tone: 'danger' });
    };

    const canAfford = view.playerGold >= mission.commission;
    const escortCount = mission.escorts?.length ?? 0;
    const npcCount = (mission.npcs?.length ?? 0) + escortCount;

    const cells: ActionBarCell[] = !instance ? [
        {
            id: 'accept',
            label: 'Accept',
            sub: mission.commission > 0 ? `${mission.commission} G` : 'Free',
            icon: { symbol: 'check', color: 'var(--accent)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            disabled: !canAfford,
            disabledReason: `Need ${mission.commission} G (you have ${view.playerGold} G).`,
            onClick: handleAccept,
        },
    ] : view.canEnterHere ? [
        {
            id: 'enter',
            label: 'Depart',
            sub: 'Choose party',
            icon: { symbol: 'login', color: 'var(--accent)' },
            accent: 'gold',
            slot: 3,
            wide: true,
            onClick: openPartyPicker,
        },
    ] : [];

    if (pickingParty) {
        return (
            <TransportPartyPickerView
                mission={mission}
                teamMembers={view.teamMembers}
                playerSlots={view.playerSlots}
                selectedIds={selectedIds}
                onToggleMember={toggleMember}
                onConfirm={handleConfirmEnter}
                onCancel={() => setPickingParty(false)}
            />
        );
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
                <MissionDetailCard title={mission.title} tag="TRANSPORT">
                    <Typography variant="body" color="text">
                        Escort the caravan from {view.originName} to {view.destinationName}.
                    </Typography>

                    <div className="mission-detail-section">
                        <Typography variant="caption" color="muted">REWARD</Typography>
                        <Typography variant="value" color="gold">
                            Delivery: +{mission.rewards.good} G (Perfect: +{mission.rewards.perfect} G)
                        </Typography>
                        {mission.commission > 0 ? (
                            <Typography variant="caption" color="muted">
                                Commission: {mission.commission} G
                            </Typography>
                        ) : null}
                        {view.loot.map((entry) => (
                            <Typography key={entry.itemId} variant="label" color="text">
                                {entry.quantity}× {entry.name}
                            </Typography>
                        ))}
                    </div>

                    <div className="mission-detail-section">
                        <Typography variant="caption" color="muted">ROUTE</Typography>
                        <Typography variant="label" color="text">From: {view.originName}</Typography>
                        <Typography variant="label" color="text">To: {view.destinationName}</Typography>
                    </div>

                    <div className="mission-detail-section">
                        <Typography variant="caption" color="muted">EXPEDITION</Typography>
                        <Typography variant="label" color="text">
                            Player slots: {view.playerSlots}
                            {escortCount > 0 ? ` · ${escortCount} escort${escortCount > 1 ? 's' : ''}` : ''}
                            {(mission.npcs?.length ?? 0) > 0 ? ` · ${mission.npcs?.length} NPC` : ''}
                        </Typography>
                        <div className="mission-members">
                            {Array.from({ length: npcCount }, (_entry, index) => (
                                <Icon
                                    key={`npc-${index}`}
                                    source={{ symbol: 'person', color: 'var(--accent-2)' }}
                                    size="s"
                                />
                            ))}
                            {Array.from({ length: view.playerSlots }, (_entry, index) => (
                                <Icon
                                    key={`slot-${index}`}
                                    source={{ symbol: 'person', color: 'var(--accent)' }}
                                    size="s"
                                />
                            ))}
                        </div>
                        {(mission.npcs ?? []).map((npc) => (
                            <Typography key={npc.id} variant="caption" color="accent2">
                                NPC · {npc.name} (Lv.{npc.level ?? 1} · {npc.hp} HP)
                            </Typography>
                        ))}
                        {(mission.escorts ?? []).map((escort) => (
                            <Typography key={escort.id} variant="caption" color="accent2">
                                Escort · {escort.name} ({escort.hp} HP · {(escort.position ?? 'back').toUpperCase()})
                            </Typography>
                        ))}
                    </div>

                    {instance && !activeRun && !view.canEnterHere ? (
                        <div className="mission-detail-section">
                            <Typography variant="caption" color="gold">
                                Accepted — travel to {view.originName} to depart.
                            </Typography>
                        </div>
                    ) : null}
                </MissionDetailCard>

                <Outlet />
            </div>
        </Layout>
    );
}
