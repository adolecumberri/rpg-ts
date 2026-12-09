import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { MissionDetailCard } from '../../components/missions/MissionDetailCard';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { ACTION_ICONS } from '../../assets/actionIcons';
import type { TransportMissionDetailView } from '../../state/missions';
import { useSessionActions } from '../../state/session';
import { useNavigation } from '../../router/NavigationProvider';
import type { AppRoute } from '../../router/routes';

/**
 * Transport / escort mission briefing screen:
 * accept -> choose temporary party -> depart into locked world-map travel.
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

    const [feedback, setFeedback] = useState<string | null>(null);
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
        setSelectedIds((current) => {
            if (current.includes(id)) return current.filter((entry) => entry !== id);
            if (current.length >= view.playerSlots) return current;
            return [...current, id];
        });
    };

    const handleAccept = () => {
        const result = acceptTransportMission(mission.id);
        setFeedback(result.message);
    };

    const handleConfirmEnter = () => {
        const started = enterTransportMissionHere(selectedIds);
        setPickingParty(false);
        if (started) {
            navigate({ name: 'map' }, { replace: true });
            return;
        }
        setFeedback('Could not enter this mission here.');
    };

    const canAfford = view.playerGold >= mission.commission;
    const npcCount = (mission.npcs?.length ?? 0) + (mission.escorts ?? 0);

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
                            {(mission.escorts ?? 0) > 0 ? ` · ${mission.escorts} escorts` : ''}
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
                                NPC · {npc.name} ({npc.hp} HP)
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

            {pickingParty ? (
                <div className="transport-overlay" role="dialog" aria-modal="true" aria-label="Temporary party">
                    <div className="transport-modal">
                        <Typography variant="title" color="accent">Temporary Party</Typography>
                        <Typography variant="caption" color="muted">
                            Select up to {view.playerSlots} squad members ({selectedIds.length}/{view.playerSlots})
                        </Typography>
                        <div className="transport-party-list">
                            {view.teamMembers.map((character) => {
                                const selected = selectedIds.includes(character.id);
                                const hpText = `HP ${character.stats.hp}/${character.stats.totalHp}`;
                                const mpText = `MP ${character.stats.mana}/${character.stats.totalMana}`;
                                return (
                                    <Button
                                        key={character.id}
                                        height="sm"
                                        label={character.name}
                                        sublabel={`${hpText} · ${mpText}`}
                                        value={selected ? '✓' : undefined}
                                        selected={selected}
                                        onClick={() => toggleMember(character.id)}
                                    />
                                );
                            })}
                            {(mission.npcs ?? []).map((npc) => (
                                <div key={npc.id} className="transport-party-row">
                                    <Typography variant="label" color="accent2">NPC · {npc.name}</Typography>
                                    <Typography variant="caption" color="muted">{npc.hp} HP</Typography>
                                </div>
                            ))}
                            {(mission.escorts ?? 0) > 0 ? (
                                <div className="transport-party-row">
                                    <Typography variant="label" color="accent2">Escorts</Typography>
                                    <Typography variant="caption" color="muted">×{mission.escorts}</Typography>
                                </div>
                            ) : null}
                        </div>
                        <div className="transport-modal-actions">
                            <Button
                                label="Start run"
                                height="md"
                                accent="gold"
                                disabled={selectedIds.length === 0}
                                onClick={handleConfirmEnter}
                            />
                            <Button label="Cancel" height="sm" onClick={() => setPickingParty(false)} />
                        </div>
                    </div>
                </div>
            ) : null}
        </Layout>
    );
}
