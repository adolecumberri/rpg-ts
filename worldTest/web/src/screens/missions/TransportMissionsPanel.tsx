import { useState } from 'react';
import { useGame } from '../../ui/GameContext';
import { RewardModal } from '../../components/combat/RewardModal';

/**
 * Minimal transport-mission board and run controls. This is the first
 * playable surface for the engine skeleton: accept a transport mission,
 * start it by entering its origin, advance the waypoint cursor, deliver
 * or flee. The richer mission map/team screen replaces this panel later.
 */
export function TransportMissionsPanel() {
    const api = useGame();
    const missions = api.session.transportMissionsList();
    const run = api.session.activeTransportRun();
    const [reward, setReward] = useState<{
        title: string;
        win: boolean;
        message: string;
        goldGained: number;
        jobLevelUps: string[];
    } | null>(null);
    const runMission = run ? missions.find((mission) => mission.id === run.missionId) : undefined;

    if (missions.length === 0) return null;

    const enter = () => {
        const run = api.session.enterTransportMissionHere();
        api.showToast(run ? 'Mission started.' : 'There is no mission to enter here.');
        api.refresh();
    };

    const accept = (missionId: string) => {
        const result = api.session.acceptTransportMission(missionId);
        api.showToast(result.message);
        api.refresh();
    };

    const advance = () => {
        if (!run) return;
        const result = api.session.advanceTransportMission(run.instanceId);
        if (result.ok && result.event?.kind === 'battle') {
            api.session.requestMissionBattle(result.event.id, api.session.currentPlaceId);
            api.refresh();
            return;
        }
        api.showToast(result.ok ?
            (result.done ? 'Route complete. Deliver the cargo.' : 'Waypoint reached.') :
            result.message);
        api.refresh();
    };

    const deliver = () => {
        if (!run) return;
        const result = api.session.deliverTransportMission(run.instanceId);
        if (!result.ok) {
            api.showToast(result.message);
            return;
        }
        setReward({
            title: result.delivery.grade.toUpperCase(),
            win: result.delivery.completed,
            message: result.delivery.completed ?
                'The cargo was delivered.' :
                'The cargo was rejected.',
            goldGained: result.delivery.rewardGold,
            jobLevelUps: result.jobLevelUps,
        });
        api.refresh();
    };

    const flee = () => {
        if (!run) return;
        if (!window.confirm('¿Huir de la misión? Perderás la carga y se considerará un robo.')) return;
        api.session.cancelTransportMission(run.instanceId, 'fled');
        api.showToast('You fled the mission and returned to the origin.');
        api.refresh();
    };

    return (
        <>
            {reward ? (
                <RewardModal
                    title={reward.title}
                    win={reward.win}
                    message={reward.message}
                    goldGained={reward.goldGained}
                    jobLevelUps={reward.jobLevelUps}
                    onContinue={() => setReward(null)}
                />
            ) : null}
            <div className="pixel-panel" style={{ marginTop: 'var(--s2)' }}>
                <div className="pixel-title">Transporte</div>
                {run ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s1)' }}>
                        <div>
                        Ruta: waypoint{' '}
                            {Math.min(run.cursor + 1, runMission?.waypoints.length ?? 1)}/
                            {runMission?.waypoints.length ?? 1} ·{' '}
                        integridad {run.cargo.integrity} · cantidad {run.cargo.quantity}/{run.cargo.maxQuantity}
                        </div>
                        <div>
                            {api.session.activeTransportPartyMembers().map((member) => {
                                const tag = member.owner === 'missionNpc' ? 'NPC ' : member.owner === 'escort' ? 'Escolta ' : '';
                                return `${tag}${member.character.name} ${member.character.stats.hp}/${member.character.stats.totalHp}`;
                            }).join(' · ')}
                        </div>
                        <div style={{ display: 'flex', gap: 'var(--s1)', flexWrap: 'wrap' }}>
                            <button type="button" className="pixel-btn" onClick={advance}>Avanzar</button>
                            <button type="button" className="pixel-btn" onClick={deliver}>Entregar</button>
                            <button type="button" className="pixel-btn pixel-btn--danger" onClick={flee}>Huir</button>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s1)' }}>
                        {missions.map((mission) => {
                            const instance = api.session.transportMissionInstance(mission.id);
                            return (
                                <div
                                    key={mission.id}
                                    style={{ display: 'flex', alignItems: 'center', gap: 'var(--s2)' }}
                                >
                                    <span style={{ flex: 1 }}>
                                        {mission.title} · {mission.originPlaceId} → {mission.destinationPlaceId}
                                    </span>
                                    <button
                                        type="button"
                                        className="pixel-btn"
                                        disabled={Boolean(instance)}
                                        onClick={() => accept(mission.id)}
                                    >
                                        {instance ? 'Aceptada' : `Aceptar (${mission.commission}g)`}
                                    </button>
                                    {instance && mission.originPlaceId === api.session.currentPlaceId ? (
                                        <button type="button" className="pixel-btn" onClick={enter}>
                                            Entrar
                                        </button>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
}
