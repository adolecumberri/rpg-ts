import { useState } from 'react';
import { useGame } from '../../ui/GameContext';
import { RewardModal } from '../../components/combat/RewardModal';
import { TeamCard } from '../../components/character/TeamCard';
import { Button } from '../../ui/buttons/Button';
import { MissionTable } from '../../components/missions/MissionTable';
import type { MissionTableRow } from '../../components/missions/MissionTable';
import { MissionView } from '../../components/missions/MissionView';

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
    const [previewId, setPreviewId] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [dialogueIndex, setDialogueIndex] = useState(0);
    const [inspectId, setInspectId] = useState<string | null>(null);
    const [reward, setReward] = useState<{
        title: string;
        win: boolean;
        message: string;
        goldGained: number;
        jobLevelUps: string[];
        itemsGained: { name: string; quantity: number }[];
        skippedLoot: string[];
    } | null>(null);
    const runMission = run ? missions.find((mission) => mission.id === run.missionId) : undefined;
    const selectedMission = selectedId ? missions.find((mission) => mission.id === selectedId) : undefined;
    const selectedInstance = selectedMission ? api.session.transportMissionInstance(selectedMission.id) : undefined;
    const transportRows: MissionTableRow[] = missions.map((mission) => ({
        id: mission.id,
        title: `${mission.title} · ${mission.originPlaceId} → ${mission.destinationPlaceId}`,
        level: 1,
        days: '—',
        commission: mission.commission,
    }));

    if (missions.length === 0) return null;

    const enter = (missionId: string) => {
        const mission = missions.find((entry) => entry.id === missionId);
        const slots = mission?.party?.playerSlots ?? api.session.team.getAll().length;
        setSelectedIds(api.session.team.getAll().slice(0, slots).map((character) => character.id));
        setPreviewId(missionId);
    };

    const togglePlayer = (id: string, slots: number) => {
        setSelectedIds((current) => {
            if (current.includes(id)) return current.filter((entry) => entry !== id);
            if (current.length >= slots) return current;
            return [...current, id];
        });
    };

    const confirmEnter = () => {
        const run = api.session.enterTransportMissionHere(selectedIds);
        api.showToast(run ? 'Mission started.' : 'There is no mission to enter here.');
        setPreviewId(null);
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
                (result.skippedLoot.length > 0 ?
                    `Entregado. Inventario lleno: ${result.skippedLoot.join(', ')}.` :
                    'The cargo was delivered.') :
                'The cargo was rejected.',
            goldGained: result.delivery.rewardGold,
            jobLevelUps: result.jobLevelUps,
            itemsGained: result.loot,
            skippedLoot: result.skippedLoot,
        });
        api.refresh();
    };

    const flee = () => {
        if (!run) return;
        if (!window.confirm('¿Huir de la misión? Perderás la carga y se considerará un robo.')) return;
        api.session.cancelTransportMission(run.instanceId, 'fled');
        setReward({
            title: 'RETREAT',
            win: false,
            message: 'You fled the mission and returned to the origin.',
            goldGained: 0,
            jobLevelUps: [],
            itemsGained: [],
            skippedLoot: [],
        });
        api.refresh();
    };

    return (
        <>
            {run?.pendingDialogueId && runMission?.dialogues?.[run.pendingDialogueId] ? (() => {
                const lines = runMission.dialogues[run.pendingDialogueId];
                const line = lines[Math.min(dialogueIndex, lines.length - 1)];
                const choose = (choice: { effects?: unknown }) => {
                    if (choice.effects) {
                        api.session.applyTransportDialogueEffects(
                            run.instanceId,
                        choice.effects as Parameters<typeof api.session.applyTransportDialogueEffects>[1],
                        );
                    }
                    nextLine();
                };
                const nextLine = () => {
                    if (dialogueIndex + 1 < lines.length) {
                        setDialogueIndex(dialogueIndex + 1);
                        return;
                    }
                    api.session.resolveTransportEvent(run.instanceId);
                    setDialogueIndex(0);
                    api.refresh();
                };
                return (
                    <div className="fight-overlay fight-end-overlay">
                        <div className="pixel-panel fight-end-modal">
                            <div className="fight-end-title">{line.speaker}</div>
                            <div className="fight-end-message">{line.text}</div>
                            {line.choices && line.choices.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s1)' }}>
                                    {line.choices.map((choice, index) => {
                                        const locked = choice.requires ? !api.session.conditionHolds(choice.requires) : false;
                                        return (
                                            <button
                                                key={`${choice.label}_${index}`}
                                                type="button"
                                                className="pixel-btn"
                                                disabled={locked}
                                                title={locked ? (choice.disabledReason ?? 'Requirement not met.') : undefined}
                                                onClick={() => choose(choice)}
                                            >
                                                {choice.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <button type="button" className="pixel-btn pixel-btn--primary" onClick={nextLine}>
                                    {dialogueIndex + 1 < lines.length ? 'Siguiente' : 'Continuar'}
                                </button>
                            )}
                        </div>
                    </div>
                );
            })() : null}
            {inspectId ? (() => {
                const character = api.session.team.getAll().find((entry) => entry.id === inspectId);
                if (!character) return null;
                const selected = selectedIds.includes(character.id);
                return (
                    <div className="fight-overlay fight-end-overlay">
                        <div className="pixel-panel fight-end-modal">
                            <div className="fight-end-title">{character.name}</div>
                            <div className="fight-end-message">
                            HP {character.stats.hp}/{character.stats.totalHp} · MP{' '}
                                {character.stats.mana}/{character.stats.totalMana}
                            </div>
                            <div style={{ display: 'flex', gap: 'var(--s1)' }}>
                                <button
                                    type="button"
                                    className="pixel-btn pixel-btn--primary"
                                    onClick={() => {
                                        const mission = missions.find((entry) => entry.id === previewId);
                                        togglePlayer(
                                            character.id,
                                            mission?.party?.playerSlots ?? 1,
                                        );
                                        setInspectId(null);
                                    }}
                                >
                                    {selected ? 'Quitar de la party' : 'Añadir a la party'}
                                </button>
                                <button type="button" className="pixel-btn" onClick={() => setInspectId(null)}>
                                Cerrar
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })() : null}
            {previewId ? (() => {
                const mission = missions.find((entry) => entry.id === previewId);
                if (!mission) return null;
                return (
                    <div className="fight-overlay fight-end-overlay">
                        <div className="pixel-panel fight-end-modal">
                            <div className="fight-end-title">PARTY TEMPORAL</div>
                            <div className="fight-end-message">
                                {mission.title} · {selectedIds.length}/{mission.party?.playerSlots ?? 0} PJ seleccionados
                            </div>
                            {api.session.team.getAll().map((character) => (
                                <TeamCard
                                    key={character.id}
                                    character={character}
                                    selected={selectedIds.includes(character.id)}
                                    onClick={() => setInspectId(character.id)}
                                />
                            ))}
                            {(mission.npcs ?? []).map((npc) => (
                                <div key={npc.id} className="fight-end-row">
                                    <span className="fight-end-row-name">NPC · {npc.name}</span>
                                    <span className="fight-end-row-value">Lv. {npc.hp} HP</span>
                                </div>
                            ))}
                            {(mission.escorts ?? 0) > 0 ? (
                                <div className="fight-end-row">
                                    <span className="fight-end-row-name">Escoltas</span>
                                    <span className="fight-end-row-value">{mission.escorts}</span>
                                </div>
                            ) : null}
                            <div style={{ display: 'flex', gap: 'var(--s1)', marginTop: 'var(--s2)' }}>
                                <button type="button" className="pixel-btn pixel-btn--primary" onClick={confirmEnter}>
                                Empezar
                                </button>
                                <button type="button" className="pixel-btn" onClick={() => setPreviewId(null)}>
                                Cancelar
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })() : null}
            {reward ? (
                <RewardModal
                    title={reward.title}
                    win={reward.win}
                    message={reward.message}
                    goldGained={reward.goldGained}
                    jobLevelUps={reward.jobLevelUps}
                    itemsGained={reward.itemsGained}
                    onContinue={() => setReward(null)}
                />
            ) : null}
            <div className="mission-transport">
                <div className="pixel-title">Transporte</div>
                {api.session.reprisals.pending().length > 0 ? (
                    <div className="fight-end-row fight-end-row--gold">
                        <span className="fight-end-row-name">Represalia pendiente</span>
                        <span className="fight-end-row-value">
                            {api.session.reprisals.pending().map((entry) => entry.placeId).join(', ')}
                        </span>
                    </div>
                ) : null}
                {run ? (
                    <MissionView title={runMission?.title ?? 'Transporte en curso'}>
                        {runMission ? (
                            <div className="mission-detail-text">
                                {runMission.originPlaceId}
                                {runMission.waypoints.map((waypoint, index) => (
                                    <span key={waypoint}>
                                        {' → '}
                                        <strong style={{ opacity: index < run.cursor ? 1 : 0.55 }}>{waypoint}</strong>
                                    </span>
                                ))}
                                {' → '}{runMission.destinationPlaceId}
                            </div>
                        ) : null}
                        <div className="mission-detail-text">
                            Ruta: waypoint{' '}
                            {Math.min(run.cursor + 1, runMission?.waypoints.length ?? 1)}/
                            {runMission?.waypoints.length ?? 1} ·{' '}
                            integridad {run.cargo.integrity} · cantidad {run.cargo.quantity}/{run.cargo.maxQuantity}
                        </div>
                        <div className="mission-detail-text">
                            {api.session.activeTransportPartyMembers().map((member) => {
                                const tag = member.owner === 'missionNpc' ? 'NPC ' : member.owner === 'escort' ? 'Escolta ' : '';
                                return `${tag}${member.character.name} ${member.character.stats.hp}/${member.character.stats.totalHp}`;
                            }).join(' · ')}
                        </div>
                        <div className="mission-detail-actions">
                            <Button height="sm" label="Avanzar" onClick={advance} />
                            <Button height="sm" label="Entregar" onClick={deliver} />
                            <Button height="sm" label="Huir" accent="danger" onClick={flee} />
                        </div>
                    </MissionView>
                ) : selectedMission ? (
                    <MissionView title={selectedMission.title}>
                        <div className="mission-detail-text">
                            {selectedMission.originPlaceId} → {selectedMission.destinationPlaceId}
                        </div>
                        <div className="mission-detail-section">
                            <div className="mission-detail-label">COMISIÓN</div>
                            <div className="mission-detail-item mission-detail-gold">
                                {selectedMission.commission} G
                            </div>
                        </div>
                        <div className="mission-detail-text">
                            Party: {selectedMission.party?.playerSlots ?? 0} personajes.
                        </div>
                        <div className="mission-detail-actions">
                            {!selectedInstance ? (
                                <Button
                                    height="sm"
                                    label="Aceptar"
                                    onClick={() => accept(selectedMission.id)}
                                />
                            ) : selectedMission.originPlaceId === api.session.currentPlaceId ? (
                                <Button
                                    height="sm"
                                    label="Entrar"
                                    onClick={() => enter(selectedMission.id)}
                                />
                            ) : null}
                            <Button height="sm" label="Volver" onClick={() => setSelectedId(null)} />
                        </div>
                    </MissionView>
                ) : (
                    <MissionTable rows={transportRows} onSelect={setSelectedId} />
                )}
            </div>
        </>
    );
}
