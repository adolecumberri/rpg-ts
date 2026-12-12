import { useEffect, useRef, useState } from 'react';
import { PLACES_BY_ID } from '@core';
import type { TransportDialogueChoice, TransportStepOutcome } from '@core/missions/transport/types';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import { DialogueView } from '../../components/dialogue/DialogueModal';
import { TransportEndScreen } from '../../components/missions/TransportEndScreen';
import { TravelEventModal } from '../../components/worldMap/TravelEventModal';
import { WorldMap } from '../../components/worldMap/WorldMap';
import { MAP_PLACE_BY_ID } from '../../constants/map';
import type { MapPlace, RegionId } from '../../constants/map';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useDiscoveredRegions, useSession, useSessionActions } from '../../state/session';
import { useMapView } from '../../state/map';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';

const TRAVEL_LEG_MS = 750;
const TRAVEL_STEP_PAUSE_MS = 220;

function smoothstep(t: number): number {
    const clamped = Math.max(0, Math.min(1, t));
    return clamped * clamped * (3 - 2 * clamped);
}

/** Samples a point along a multi-segment polyline at normalized progress t in [0, 1]. */
function pointAlongPolyline(
    points: readonly { x: number; y: number }[],
    progress: number,
): { x: number; y: number } | null {
    if (points.length === 0) return null;
    if (points.length === 1) return points[0];
    const clamped = Math.max(0, Math.min(1, progress));
    const segCount = points.length - 1;
    const scaled = clamped * segCount;
    const segIndex = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - segIndex;
    const from = points[segIndex];
    const to = points[segIndex + 1];
    return {
        x: from.x + (to.x - from.x) * localT,
        y: from.y + (to.y - from.y) * localT,
    };
}

/**
 * The world map screen: renders the pixel-art map in the main viewport,
 * allows traveling to any reachable place (including the current one to
 * trigger origin missions), and locks into animated caravan travel while
 * a transport mission is active.
 */
export function MapScreen() {
    const session = useSession();
    const discovered = useDiscoveredRegions();
    const {
        travel,
        revealAllRegions,
        advanceTransportMission,
        applyTransportDialogueEffects,
        recordChoiceUsed,
        resolveTransportEvent,
        deliverTransportMission,
        cancelTransportMission,
        clearTransportSummary,
        requestMissionBattle,
        openBattle,
    } = useSessionActions();
    const view = useMapView(session);
    const { navigate } = useNavigation();

    const [selectedRegion, setSelectedRegion] = useState<RegionId | null>(null);
    const [selectedPlace, setSelectedPlace] = useState<MapPlace | null>(null);
    const [pendingOutcome, setPendingOutcome] = useState<TransportStepOutcome | null>(null);
    const [dialogueIndex, setDialogueIndex] = useState(0);
    const [confirmFlee, setConfirmFlee] = useState(false);

    const transportSummary = session.pendingTransportSummary();

    const activeTransport = view.activeTransport;
    const activeInstanceId = activeTransport?.instance.instanceId ?? null;
    const activeCursor = activeTransport?.instance.cursor ?? 0;
    const totalLegs = activeTransport?.totalLegs ?? 1;
    const totalWaypoints = activeTransport?.mission.waypoints.length ?? 0;
    const hasPendingDialogue = Boolean(activeTransport?.pendingDialogue);
    const pendingBattleId = activeTransport?.instance.pendingBattleId ?? null;
    const hasPendingBattle = Boolean(pendingBattleId);

    const [visualProgress, setVisualProgress] = useState<number>(() => (
        activeTransport ? Math.min(1, activeCursor / totalLegs) : 0
    ));
    const progressRef = useRef(visualProgress);
    const prevInstanceIdRef = useRef<string | null>(activeInstanceId);
    const pauseNextLegRef = useRef(false);

    if (prevInstanceIdRef.current !== activeInstanceId) {
        prevInstanceIdRef.current = activeInstanceId;
        const resetT = activeTransport ? Math.min(1, activeCursor / totalLegs) : 0;
        progressRef.current = resetT;
        pauseNextLegRef.current = false;
    }

    useEffect(() => {
        if (!activeInstanceId) return;
        setSelectedPlace(null);
        setPendingOutcome(null);
        setDialogueIndex(0);
        setConfirmFlee(false);
        setVisualProgress(progressRef.current);
    }, [activeInstanceId]);

    const effectiveOutcome: TransportStepOutcome | null =
        pendingOutcome ??
        (pendingBattleId ? {
            kind: 'battle',
            title: 'Ambush on the Road',
            fightId: pendingBattleId,
            message: 'Hostiles block the caravan route ahead!',
        } : null);

    // Automated leg-by-leg pointer animation & event trigger loop during locked travel.
    useEffect(() => {
        if (!activeTransport || !activeInstanceId) return;
        if (hasPendingDialogue || hasPendingBattle || effectiveOutcome || confirmFlee || transportSummary) return;

        const legSpan = 1 / totalLegs;
        const fromT = progressRef.current;
        const toT = Math.min(1, (activeCursor + 1) / totalLegs);
        const remainingFrac = legSpan > 0 ? Math.max(0, Math.min(1, (toT - fromT) / legSpan)) : 1;
        const durationMs = Math.max(250, Math.round(TRAVEL_LEG_MS * remainingFrac));
        const delayMs = pauseNextLegRef.current ? TRAVEL_STEP_PAUSE_MS : 0;
        pauseNextLegRef.current = false;

        let cancelled = false;
        let rafId = 0;
        let startTimer: number | null = null;

        const finishLeg = () => {
            if (cancelled) return;
            progressRef.current = toT;
            setVisualProgress(toT);

            if (activeCursor < totalWaypoints) {
                const result = advanceTransportMission(activeInstanceId);
                if (cancelled) return;
                if (!result.ok) {
                    setPendingOutcome({
                        kind: 'event',
                        title: 'Travel Notice',
                        message: result.message,
                    });
                    return;
                }
                if (result.event?.kind === 'battle') {
                    setPendingOutcome(result.outcome ?? {
                        kind: 'battle',
                        title: 'Ambush on the Road',
                        fightId: result.event.id,
                        message: result.message ?? 'Hostiles block the caravan route ahead!',
                    });
                    return;
                }
                if (result.event?.kind === 'dialogue') {
                    setDialogueIndex(0);
                    setPendingOutcome(null);
                    return;
                }
                if (result.outcome) {
                    setPendingOutcome(result.outcome);
                    return;
                }
                pauseNextLegRef.current = true;
                return;
            }

            const delivered = deliverTransportMission(activeInstanceId);
            if (cancelled) return;
            if (!delivered.ok) {
                setPendingOutcome({
                    kind: 'event',
                    title: 'Delivery Notice',
                    message: delivered.message,
                });
                return;
            }
        };

        const beginTween = () => {
            if (cancelled) return;
            const startedAt = performance.now();
            const tick = (now: number) => {
                if (cancelled) return;
                const raw = durationMs > 0 ? (now - startedAt) / durationMs : 1;
                if (raw >= 1) {
                    finishLeg();
                    return;
                }
                const nextT = fromT + (toT - fromT) * smoothstep(raw);
                progressRef.current = nextT;
                setVisualProgress(nextT);
                rafId = window.requestAnimationFrame(tick);
            };
            rafId = window.requestAnimationFrame(tick);
        };

        if (delayMs > 0) {
            startTimer = window.setTimeout(beginTween, delayMs);
        } else {
            beginTween();
        }

        return () => {
            cancelled = true;
            if (startTimer !== null) window.clearTimeout(startTimer);
            if (rafId) window.cancelAnimationFrame(rafId);
        };
        // Re-runs when cursor/pause state advances to the next leg.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        activeInstanceId,
        activeCursor,
        totalLegs,
        totalWaypoints,
        hasPendingDialogue,
        hasPendingBattle,
        effectiveOutcome,
        confirmFlee,
        transportSummary,
    ]);

    const handleLaunchPendingBattle = () => {
        const fightId = effectiveOutcome?.fightId ?? pendingBattleId;
        if (!activeTransport || !fightId) return;
        const battlePlaceId = view.currentPlaceId ?? activeTransport.mission.originPlaceId;
        const missionId = activeTransport.mission.id;
        setPendingOutcome(null);
        requestMissionBattle(fightId, battlePlaceId);
        openBattle({
            fightId,
            placeId: battlePlaceId,
            missionId,
            missionTransport: true,
            returnRoute: { name: 'map' },
        });
        navigate({ name: 'combat', combatId: fightId });
    };

    const handleDismissOutcome = () => {
        setPendingOutcome(null);
        pauseNextLegRef.current = true;
    };

    const handleDialogueStep = (choice?: TransportDialogueChoice, choiceKey?: string) => {
        if (!activeTransport || !activeTransport.pendingDialogue) return;
        if (choiceKey) {
            recordChoiceUsed(choiceKey);
        }
        if (choice?.effects) {
            applyTransportDialogueEffects(activeTransport.instance.instanceId, choice.effects);
        }
        if (dialogueIndex + 1 < activeTransport.pendingDialogue.lines.length) {
            setDialogueIndex((current) => current + 1);
            return;
        }
        resolveTransportEvent(activeTransport.instance.instanceId);
        setDialogueIndex(0);
    };

    const handleConfirmFlee = () => {
        if (!activeTransport) return;
        cancelTransportMission(activeTransport.instance.instanceId, 'fled');
        setConfirmFlee(false);
    };

    const handleTransportEndContinue = () => {
        const destination = transportSummary?.landedPlaceId ?? view.currentPlaceId;
        clearTransportSummary();
        setPendingOutcome(null);
        if (destination && isPlaceId(destination)) {
            navigate({ name: 'world', placeId: destination }, { replace: true });
            return;
        }
        navigate({ name: 'home' }, { replace: true });
    };

    const travelPointer = activeTransport && activeTransport.routePoints.length > 0 ?
        pointAlongPolyline(activeTransport.routePoints, visualProgress) :
        null;

    const shown = selectedPlace ?? view.currentMapPlace;
    const shownName = shown ?
        (isPlaceId(shown.placeId) ? PLACES_BY_ID[shown.placeId].name : shown.name) :
        view.currentPlaceName;
    const shownMissions = shown ? (view.missionsByPlaceId.get(shown.placeId) ?? []) : [];
    const missionSuffix = shownMissions.length > 0 ?
        shownMissions.length > 1 ?
            `! ${shownMissions[0].title} (+${shownMissions.length - 1})` :
            `! ${shownMissions[0].title}` :
        null;
    const suffix = missionSuffix ?? view.statusSuffix;
    const banner = activeTransport ?
        `${activeTransport.mission.title} · To ${activeTransport.destinationName}` :
        suffix ?
            `${shownName} · ${suffix}` :
            shownName;

    const shownTarget = shown ? view.targetByPlaceId.get(shown.placeId) : undefined;
    const isCurrentPlace = shown?.placeId === view.currentPlaceId;
    const canTravel = Boolean(
        !activeTransport &&
        shown &&
        view.reachablePlaceIds.has(shown.placeId) &&
        shownTarget?.allowed,
    );
    const disabledReason = shownTarget?.reason ?? 'You cannot reach this place.';

    const handleGo = () => {
        if (!shown || !canTravel) return;
        const result = travel(shown.placeId);
        if (result.ok) {
            setSelectedPlace(null);
            if (result.transportStarted) {
                return;
            }
            if (result.pendingBattle) {
                navigate({ name: 'combat', combatId: result.pendingBattle.fightId });
                return;
            }
            navigate({ name: 'world', placeId: result.placeId });
        }
    };

    const handleBack = () => {
        if (selectedPlace) {
            setSelectedPlace(null);
            return;
        }
        navigate(view.currentPlaceId ? { name: 'world', placeId: view.currentPlaceId } : { name: 'home' });
    };

    const activeDialogueEntry = activeTransport?.pendingDialogue ?
        activeTransport.pendingDialogue.lines[
            Math.min(dialogueIndex, activeTransport.pendingDialogue.lines.length - 1)
        ] :
        null;

    const lockedTravel = Boolean(activeTransport || transportSummary);

    const cells: ActionBarCell[] = activeTransport ? [
        {
            id: 'flee',
            label: 'Flee',
            sub: 'Abandon cargo',
            icon: { symbol: 'directions_run', color: 'var(--danger)' },
            accent: 'danger',
            slot: 7,
            wide: true,
            disabled: Boolean(activeDialogueEntry || transportSummary || effectiveOutcome || hasPendingBattle),
            disabledReason: 'Resolve the current event first.',
            onClick: () => setConfirmFlee(true),
        },
    ] : transportSummary ? [] : [
        {
            id: 'go',
            label: 'Go',
            sub: isCurrentPlace ?
                (shownMissions.length > 0 ? 'Start mission' : 'Enter') :
                'Travel',
            icon: { symbol: 'directions_walk', color: 'var(--accent)' },
            disabled: !canTravel,
            disabledReason,
            onClick: handleGo,
        },
        {
            id: 'reveal',
            label: 'Reveal',
            sub: 'All regions',
            icon: { symbol: 'travel_explore', color: 'var(--accent)' },
            onClick: revealAllRegions,
        },
    ];

    const remainingDialogueLines = activeTransport?.pendingDialogue ?
        Math.max(1, activeTransport.pendingDialogue.lines.length - dialogueIndex) :
        0;

    return (
        <>
            <Layout
                top={
                    <>
                        <Typography variant="title" truncate>
                            {activeTransport ? activeTransport.mission.title : 'World Map'}
                        </Typography>
                        <Icon source={ACTION_ICONS.map} size="s" />
                    </>
                }
                bottom={
                    <ActionBar
                        size="lg"
                        banner={banner}
                        cells={cells}
                        back={lockedTravel ? undefined : { label: 'Back', onClick: handleBack }}
                    />
                }
            >
                <div className="map-stage">
                    <WorldMap
                        discoveredRegions={discovered}
                        selectedRegion={selectedRegion}
                        onRegionSelect={setSelectedRegion}
                        onMapPlaceClick={(placeId) => {
                            if (lockedTravel) return;
                            setSelectedPlace(MAP_PLACE_BY_ID[placeId] ?? null);
                        }}
                        currentLocationId={view.currentPlaceId ?? null}
                        selectedPlaceId={lockedTravel ? null : (selectedPlace?.placeId ?? null)}
                        reachablePlaceIds={view.reachablePlaceIds}
                        hiddenPlaceIds={view.hiddenPlaceIds}
                        missionPlaceIds={view.missionPlaceIds}
                        routePlaceIds={view.routePlaceIds}
                        routePoints={view.routePoints}
                        routeProgress={activeTransport ? visualProgress : view.routeProgress}
                        travelPointer={travelPointer}
                        locked={lockedTravel}
                        onRevealAllRegions={revealAllRegions}
                        onOpenMarbleBags={() => navigate({ name: 'devBags' })}
                        undiscovered="select"
                    />

                    {activeTransport ? (
                        <div className="map-travel-hud" role="status">
                            <div className="map-travel-pill">
                                <Typography variant="caption" color="gold" truncate>
                                    {activeTransport.originName} → {activeTransport.destinationName}
                                </Typography>
                                <Typography variant="caption" color="text" className="map-travel-cargo">
                                    Cargo {activeTransport.instance.cargo.quantity}/{activeTransport.instance.cargo.maxQuantity}
                                    {' '}· {activeTransport.instance.cargo.integrity}%
                                </Typography>
                            </div>
                        </div>
                    ) : null}

                    {effectiveOutcome && !activeDialogueEntry && !transportSummary && !confirmFlee ? (
                        <TravelEventModal
                            outcome={effectiveOutcome}
                            onContinue={handleDismissOutcome}
                            onFight={handleLaunchPendingBattle}
                        />
                    ) : null}

                    {confirmFlee ? (
                        <div className="map-travel-overlay" role="dialog" aria-modal="true" aria-label="Confirm retreat">
                            <div className="map-travel-modal">
                                <Typography variant="title" color="danger">Abandon mission?</Typography>
                                <Typography variant="body" color="text">
                                    Fleeing loses the cargo and counts as theft.
                                </Typography>
                                <div className="map-travel-actions">
                                    <Button label="Flee" height="md" accent="danger" onClick={handleConfirmFlee} />
                                    <Button label="Stay" height="sm" onClick={() => setConfirmFlee(false)} />
                                </div>
                            </div>
                        </div>
                    ) : null}
                </div>
            </Layout>

            {transportSummary ? (
                <TransportEndScreen
                    summary={transportSummary}
                    onContinue={handleTransportEndContinue}
                />
            ) : null}

            {activeDialogueEntry ? (
                <DialogueView
                    speaker={activeDialogueEntry.line.speaker}
                    text={activeDialogueEntry.line.text}
                    portrait={activeDialogueEntry.line.portrait}
                    side={activeDialogueEntry.line.side}
                    remaining={remainingDialogueLines}
                    translucent
                    choices={activeDialogueEntry.choices.map((entry, index) => ({
                        id: `travel-choice-${index}`,
                        label: entry.choice.label,
                        sub: entry.sub,
                        disabled: entry.disabled,
                        disabledReason: entry.choice.disabledReason,
                        onClick: () => handleDialogueStep(entry.choice, entry.choiceKey),
                    }))}
                    onAdvance={() => handleDialogueStep()}
                />
            ) : null}
        </>
    );
}
