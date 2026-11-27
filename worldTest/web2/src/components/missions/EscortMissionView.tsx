import { useState } from 'react';
import { PLACES_BY_ID } from '@core';
import { useGame } from '../../ui/GameContext';
import { RewardModal } from '../combat/RewardModal';
import { TeamCard } from '../character/TeamCard';
import { Button } from '../../ui/buttons/Button';
import { OptionsBar } from '../chrome/OptionsBar';
import { MissionView } from './MissionView';

/**
 * The escort/transport mission detail, rendered with the same
 * MissionView shell and mission-detail classes as a normal mission.
 * The run controls (advance/deliver/flee) live in this view too, so the
 * old separate transport board no longer needs its own section.
 */
export function EscortMissionView({
    missionId,
    onBack,
}: {
    missionId: string;
    onBack: () => void;
}) {
    const api = useGame();
    const missions = api.session.transportMissionsList();
    const mission = missions.find((entry) => entry.id === missionId);
    const run = api.session.activeTransportRun();
    const instance = mission ? api.session.transportMissionInstance(mission.id) : undefined;
    const activeRun = run && run.missionId === missionId ? run : undefined;

    const [previewId, setPreviewId] = useState<string | null>(null);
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

    if (!mission) return null;

    const placeName = (id: string) => PLACES_BY_ID[id]?.name ?? id;

    const enter = () => {
        const slots = mission.party?.playerSlots ?? api.session.team.getAll().length;
        setSelectedIds(api.session.team.getAll().slice(0, slots).map((character) => character.id));
        setPreviewId(mission.id);
    };

    const togglePlayer = (id: string) => {
        setSelectedIds((current) => {
            if (current.includes(id)) return current.filter((entry) => entry !== id);
            if (current.length >= (mission.party?.playerSlots ?? 1)) return current;
            return [...current, id];
        });
    };

    const confirmEnter = () => {
        const started = api.session.enterTransportMissionHere(selectedIds);
        api.showToast(started ? 'Mission started.' : 'There is no mission to enter here.');
        setPreviewId(null);
        api.refresh();
    };

    const accept = () => {
        const result = api.session.acceptTransportMission(mission.id);
        api.showToast(result.message);
        api.refresh();
    };

    const advance = () => {
        if (!activeRun) return;
        const result = api.session.advanceTransportMission(activeRun.instanceId);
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
        if (!activeRun) return;
        const result = api.session.deliverTransportMission(activeRun.instanceId);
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
        if (!activeRun) return;
        if (!window.confirm('¿Huir de la misión? Perderás la carga y se considerará un robo.')) return;
        api.session.cancelTransportMission(activeRun.instanceId, 'fled');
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
            {activeRun?.pendingDialogueId && mission.dialogues?.[activeRun.pendingDialogueId] ? (() => {
                const lines = mission.dialogues[activeRun.pendingDialogueId];
                const line = lines[Math.min(dialogueIndex, lines.length - 1)];
                const nextLine = () => {
                    if (dialogueIndex + 1 < lines.length) {
                        setDialogueIndex(dialogueIndex + 1);
                        return;
                    }
                    api.session.resolveTransportEvent(activeRun.instanceId);
                    setDialogueIndex(0);
                    api.refresh();
                };
                const choose = (choice: { effects?: unknown }) => {
                    if (choice.effects) {
                        api.session.applyTransportDialogueEffects(
                            activeRun.instanceId,
                            choice.effects as Parameters<typeof api.session.applyTransportDialogueEffects>[1],
                        );
                    }
                    nextLine();
                };
                return (
                    <div className="fight-overlay fight-end-overlay">
                        <div className="pixel-panel fight-end-modal">
                            <div className="fight-end-title">{line.speaker}</div>
                            <div className="fight-end-message">{line.text}</div>
                            <div className="mission-detail-actions">
                                {line.choices && line.choices.length > 0 ? (
                                    line.choices.map((choice, index) => {
                                        const locked = choice.requires ? !api.session.conditionHolds(choice.requires) : false;
                                        return (
                                            <Button
                                                key={`${choice.label}_${index}`}
                                                height="sm"
                                                label={choice.label}
                                                disabled={locked}
                                                onClick={() => choose(choice)}
                                            />
                                        );
                                    })
                                ) : (
                                    <Button
                                        height="sm"
                                        label={dialogueIndex + 1 < lines.length ? 'Siguiente' : 'Continuar'}
                                        onClick={nextLine}
                                    />
                                )}
                            </div>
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
                            <div className="mission-detail-actions">
                                <Button
                                    height="sm"
                                    label={selected ? 'Quitar de la party' : 'Añadir a la party'}
                                    onClick={() => {
                                        togglePlayer(character.id);
                                        setInspectId(null);
                                    }}
                                />
                                <Button height="sm" label="Cerrar" onClick={() => setInspectId(null)} />
                            </div>
                        </div>
                    </div>
                );
            })() : null}

            {previewId ? (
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
                        <div className="mission-detail-actions">
                            <Button height="sm" label="Empezar" onClick={confirmEnter} />
                            <Button height="sm" label="Cancelar" onClick={() => setPreviewId(null)} />
                        </div>
                    </div>
                </div>
            ) : null}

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

            <div className="team-main">
                <MissionView title={mission.title}>
                    <div className="mission-detail-desc">
                        <div className="mission-detail-line">
                        Escolta la caravana desde {placeName(mission.originPlaceId)} hasta{' '}
                            {placeName(mission.destinationPlaceId)}.
                        </div>
                    </div>

                    <div className="mission-detail-section">
                        <div className="mission-detail-label">RECOMPENSA</div>
                        <div className="mission-detail-item mission-detail-gold">
                            Entrega: {mission.rewards.good} G
                        </div>
                        {(mission.loot ?? []).map((entry) => (
                            <div key={entry.itemId} className="mission-detail-item">
                                {entry.quantity}× {api.session.itemTable.get(entry.itemId)?.name ?? entry.itemId}
                            </div>
                        ))}
                    </div>

                    <div className="mission-detail-section">
                        <div className="mission-detail-label">LUGAR</div>
                        <div className="mission-detail-text">Desde: {placeName(mission.originPlaceId)}</div>
                        <div className="mission-detail-text">Hasta: {placeName(mission.destinationPlaceId)}</div>
                        {mission.waypoints.length > 0 ? (
                            <div className="mission-detail-text">
                                Ruta: {mission.waypoints.map(placeName).join(' → ')}
                            </div>
                        ) : null}
                    </div>

                    <div className="mission-detail-section">
                        <div className="mission-detail-label">EXPEDICIÓN</div>
                        <div className="mission-detail-text">
                            Equipo temporal: {mission.party?.playerSlots ?? 0} huecos de jugador
                            {(mission.escorts ?? 0) > 0 ? ' · ' + mission.escorts + ' escorts' : ''}
                            {(mission.npcs?.length ?? 0) > 0 ? ' · ' + (mission.npcs?.length ?? 0) + ' NPC' : ''}
                        </div>
                        <div className="mission-members">
                            {Array.from({ length: (mission.npcs?.length ?? 0) + (mission.escorts ?? 0) }, (_entry, index) => (
                                <span
                                    key={'npc-' + index}
                                    className="mission-member-icon mission-member-icon--npc material-symbol"
                                    aria-hidden="true"
                                >
                                    person
                                </span>
                            ))}
                            {Array.from({ length: mission.party?.playerSlots ?? 0 }, (_entry, index) => (
                                <span
                                    key={'slot-' + index}
                                    className="mission-member-icon material-symbol"
                                    aria-hidden="true"
                                >
                                    person
                                </span>
                            ))}
                        </div>
                        {(mission.npcs ?? []).map((npc) => (
                            <div key={npc.id} className="mission-detail-item">NPC · {npc.name}</div>
                        ))}
                    </div>

                    {activeRun ? (
                        <div className="mission-detail-section">
                            <div className="mission-detail-label">EN CURSO</div>
                            <div className="mission-detail-text">
                            Waypoint {Math.min(activeRun.cursor + 1, mission.waypoints.length || 1)}/
                                {mission.waypoints.length || 1} · integridad {activeRun.cargo.integrity}
                                {' '}· cantidad {activeRun.cargo.quantity}/{activeRun.cargo.maxQuantity}
                            </div>

                        </div>
                    ) : null}
                </MissionView>
            </div>
            <OptionsBar
                options={activeRun ? [
                    {
                        id: 'advance',
                        label: 'Avanzar',
                        icon: { symbol: 'map', color: '#f2ca50' },
                        onClick: advance,
                    },
                    {
                        id: 'deliver',
                        label: 'Entregar',
                        icon: { symbol: 'inventory_2', color: '#f2ca50' },
                        onClick: deliver,
                    },
                    {
                        id: 'flee',
                        label: 'Huir',
                        icon: { symbol: 'directions_run', color: '#f2ca50' },
                        tone: 'danger',
                        onClick: flee,
                    },
                ] : !instance ? [
                    {
                        id: 'accept',
                        label: 'Aceptar',
                        icon: { symbol: 'check', color: '#f2ca50' },
                        slot: 3,
                        wide: true,
                        onClick: accept,
                    },
                ] : mission.originPlaceId === api.session.currentPlaceId ? [
                    {
                        id: 'enter',
                        label: 'Entrar',
                        icon: { symbol: 'login', color: '#f2ca50' },
                        slot: 3,
                        wide: true,
                        onClick: enter,
                    },
                ] : []}
                back={{ label: 'Volver', wide: true, onClick: onBack }}
            />
        </>
    );
}
