import { useEffect, useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import type { PlaceAction } from '@core';
import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell, ActionBarCellWidth, ActionIcon } from '../../components/actionBar/ActionBar';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { placeImageOf } from '../../assets/places';
import {
    WORLD_ACTION_ICON_BY_KIND,
    WORLD_FULL_BAR_MAX,
    WORLD_GLOBAL_OPTIONS,
} from '../../constants/world';
import { Typography } from '../../ui/typography/Typography';
import { useSession, useSessionActions } from '../../state/session';
import { useWorldView } from '../../state/world';
import { useNavigation } from '../../router/NavigationProvider';
import { isPlaceId } from '../../utils/places';
import type { PlaceId } from '../../utils/places';
import { LookAroundView } from './LookAroundView';
import { FountainView } from './FountainView';
import './WorldScreen.css';

type PlaceSubView = 'place' | 'look_around' | 'fountain';

function defaultIconFor(action: PlaceAction): ActionIcon | undefined {
    const iconKey = WORLD_ACTION_ICON_BY_KIND[action.kind];
    if (iconKey) return ACTION_ICONS[iconKey];
    if (action.icon) return action.icon;
    switch (action.kind) {
    case 'fountain':
        return { symbol: 'water_drop', color: 'var(--heal)' };
    case 'rest':
        return { symbol: 'bed', color: 'var(--accent)' };
    case 'message':
        return { symbol: 'chat', color: 'var(--accent)' };
    case 'fight':
    case 'fight_group':
        return { symbol: 'swords', color: 'var(--danger)' };
    case 'task':
        return { symbol: 'agriculture', color: 'var(--accent)' };
    case 'team':
        return { symbol: 'groups', color: 'var(--accent)' };
    case 'mission':
        return { symbol: 'description', color: 'var(--accent)' };
    default:
        return undefined;
    }
}

/** One place: hero art + NPCs in the body, place/global/travel actions in the bar. */
export function WorldScreen() {
    const { placeId = '' } = useParams();
    const session = useSession();
    const {
        travel,
        pickUpCorpse,
        reviveAtFountain,
        rest,
        awardGold,
        completeTask,
        startMissionBattle,
        openBattle,
    } = useSessionActions();
    const view = useWorldView(session, placeId);
    const { navigate } = useNavigation();

    const [subView, setSubView] = useState<PlaceSubView>('place');
    const [feedback, setFeedback] = useState<string | null>(null);

    useEffect(() => {
        setSubView('place');
        setFeedback(null);
    }, [placeId]);

    if (!view) {
        throw new Error(`Unknown place: ${placeId}`);
    }

    const currentPlaceId: PlaceId | undefined = isPlaceId(view.place.id) ? view.place.id : undefined;

    if (subView === 'look_around') {
        return (
            <LookAroundView
                placeName={view.place.name}
                corpses={view.corpses}
                livingParty={view.livingParty}
                feedback={feedback}
                onPickUp={(characterId, carrierId) => {
                    const result = pickUpCorpse(characterId, carrierId);
                    setFeedback(result.message);
                }}
                onBack={() => {
                    setFeedback(null);
                    setSubView('place');
                }}
            />
        );
    }

    if (subView === 'fountain') {
        return (
            <FountainView
                candidates={view.fountainCandidates}
                feedback={feedback}
                onRevive={(characterId) => {
                    const result = reviveAtFountain(characterId);
                    setFeedback(result.message);
                }}
                onBack={() => {
                    setFeedback(null);
                    setSubView('place');
                }}
            />
        );
    }

    const buildActionCell = (action: PlaceAction): ActionBarCell => {
        const icon = defaultIconFor(action);
        const base: ActionBarCell = {
            id: `action-${action.id}`,
            label: action.label,
            icon,
        };

        switch (action.kind) {
        case 'mission_board':
            return {
                ...base,
                sub: 'The Hall',
                onClick: currentPlaceId ?
                    () => navigate({ name: 'placeMissions', placeId: currentPlaceId }) :
                    undefined,
            };
        case 'shop': {
            const shopId = action.shopId ?? action.id;
            const closed = view.shopClosedIds.has(shopId);
            return {
                ...base,
                sub: 'Goods',
                disabled: closed,
                disabledReason: 'Closed',
                onClick: currentPlaceId ?
                    () => navigate({ name: 'shop', placeId: currentPlaceId, shopId }) :
                    undefined,
            };
        }
        case 'look_around': {
            const count = view.corpses.length;
            return {
                ...base,
                badge: count > 0 ? String(count) : undefined,
                sub: 'Inspect',
                disabled: count === 0,
                disabledReason: 'Nothing to look around.',
                onClick: () => {
                    setFeedback(null);
                    setSubView('look_around');
                },
            };
        }
        case 'fountain': {
            const count = view.fountainCandidates.length;
            return {
                ...base,
                badge: count > 0 ? String(count) : undefined,
                sub: count > 0 ? 'Revive' : 'Spring',
                onClick: () => {
                    setFeedback(null);
                    setSubView('fountain');
                },
            };
        }
        case 'message':
            return {
                ...base,
                onClick: () => {
                    if (action.gold) awardGold(action.gold);
                    setFeedback(action.message);
                },
            };
        case 'rest':
            return {
                ...base,
                onClick: () => {
                    rest();
                    setFeedback('Party rested.');
                },
            };
        case 'task':
            return {
                ...base,
                onClick: () => {
                    const result = completeTask(action);
                    setFeedback(result.message);
                },
            };
        case 'team':
            return { ...base, onClick: () => navigate({ name: 'team' }) };
        case 'mission':
            return { ...base, onClick: () => navigate({ name: 'mission', missionId: action.missionId }) };
        case 'fight':
            return {
                ...base,
                accent: 'danger',
                onClick: () => {
                    openBattle({
                        fightId: action.npcId,
                        placeId: view.place.id,
                        missionId: '',
                    });
                    navigate({ name: 'combat', combatId: action.npcId });
                },
            };
        case 'fight_group': {
            const fightId = action.fightId ?? action.id;
            return {
                ...base,
                accent: 'danger',
                onClick: () => {
                    openBattle({
                        fightId,
                        placeId: view.place.id,
                        missionId: '',
                    });
                    navigate({ name: 'combat', combatId: fightId });
                },
            };
        }
        default:
            return base;
        }
    };

    const actionCells: ActionBarCell[] = view.place.menu === false ?
        (view.corpses.length > 0 ? [{
            id: 'look-corpses',
            label: 'Look around',
            badge: String(view.corpses.length),
            sub: 'Inspect',
            icon: ACTION_ICONS.look,
            onClick: () => {
                setFeedback(null);
                setSubView('look_around');
            },
        }] : []) :
        view.place.actions.map(buildActionCell);

    const globalCells: ActionBarCell[] = WORLD_GLOBAL_OPTIONS.map((option) => ({
        id: option.id,
        label: option.label,
        sub: option.sub,
        icon: option.icon,
        onClick: () => navigate(option.route),
    }));

    const travelCells: ActionBarCell[] = view.place.connections.map((connection) => ({
        id: connection.to,
        label: connection.label,
        onClick: () => {
            const result = travel(connection.to);
            if (result.ok) {
                if (result.transportStarted) {
                    navigate({ name: 'map' });
                    return;
                }
                if (result.pendingBattle) {
                    navigate({ name: 'combat', combatId: result.pendingBattle.fightId });
                    return;
                }
                navigate({ name: 'world', placeId: result.placeId });
            } else if (result.reason) {
                setFeedback(result.reason);
            }
        },
    }));

    const battleMissionCells: ActionBarCell[] = view.battleReadyMissions.map((entry) => ({
        id: `mission-fight-${entry.missionId}`,
        label: 'Start fight',
        sub: entry.title,
        icon: { symbol: 'swords', color: 'var(--danger)' },
        accent: 'danger',
        onClick: () => {
            const result = startMissionBattle(entry.missionId);
            if (result.pendingBattle) {
                openBattle(result.pendingBattle);
                navigate({ name: 'combat', combatId: result.pendingBattle.fightId });
            }
        },
    }));

    const cells: ActionBarCell[] = [...battleMissionCells, ...actionCells, ...globalCells, ...travelCells];
    const barWidth: ActionBarCellWidth = cells.length <= WORLD_FULL_BAR_MAX ? 'full' : 'half';
    const barCells: ActionBarCell[] = cells.map((cell) => ({ ...cell, width: barWidth }));

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>{view.place.name}</Typography>
                    {view.place.subtitle ? (
                        <Typography variant="caption" color="muted" truncate>
                            {view.place.subtitle}
                        </Typography>
                    ) : null}
                </>
            }
            bottom={<ActionBar cells={barCells} size="lg" />}
        >
            <div className="world-body">
                <img className="world-hero" src={placeImageOf(view.place.image)} alt={view.place.name} />
                <div className="world-caption">
                    {feedback ? (
                        <div className="world-notice" role="status">
                            <Typography variant="label" color="accent">{feedback}</Typography>
                        </div>
                    ) : null}
                    <Typography variant="body">{view.place.description}</Typography>
                    {view.activeMissions.length > 0 ? (
                        <div className="world-list">
                            {view.activeMissions.map((mission) => (
                                <Typography key={mission.missionId} variant="label" color="gold">
                                    ! {mission.title}
                                </Typography>
                            ))}
                        </div>
                    ) : null}
                    {view.npcs.length > 0 ? (
                        <div className="world-list">
                            {view.npcs.map((npc) => (
                                <Typography key={npc.id} variant="label" color="muted">
                                    {npc.character.name}
                                </Typography>
                            ))}
                        </div>
                    ) : null}
                    <Outlet />
                </div>
            </div>
        </Layout>
    );
}
