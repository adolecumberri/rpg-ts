import { useGame } from '../../ui/GameContext';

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
    const runMission = run ? missions.find((mission) => mission.id === run.missionId) : undefined;

    if (missions.length === 0) return null;

    const accept = (missionId: string) => {
        const result = api.session.acceptTransportMission(missionId);
        api.showToast(result.message);
        api.refresh();
    };

    const advance = () => {
        if (!run) return;
        const result = api.session.advanceTransportMission(run.instanceId);
        api.showToast(result.ok ?
            (result.done ? 'Route complete. Deliver the cargo.' : 'Waypoint reached.') :
            result.message);
        api.refresh();
    };

    const deliver = () => {
        if (!run) return;
        const result = api.session.deliverTransportMission(run.instanceId);
        api.showToast(result.ok ?
            `Delivery: ${result.delivery.grade} · ${result.delivery.rewardGold}g` :
            result.message);
        api.refresh();
    };

    const flee = () => {
        if (!run) return;
        api.session.cancelTransportMission(run.instanceId, 'fled');
        api.showToast('You fled the mission and returned to the origin.');
        api.refresh();
    };

    return (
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
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
