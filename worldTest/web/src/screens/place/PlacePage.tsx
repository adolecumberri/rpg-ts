import { useState } from 'react';
import { FLAGS } from '@core';
import { useGame } from '../../game/GameContext';
import { OptionsBar } from '../../components/chrome/OptionsBar';
import type { OptionSpec } from '../../components/chrome/OptionsBar';
import { TeamCard } from '../../components/character/TeamCard';
import { placeImageOf } from '../../assets/places';
import { ACTION_ICONS } from '../../assets/actionIcons';
import { WorldMapScreen } from '../map/WorldMapScreen';
import type { PendingBattle } from '../../components/dialogue/MessageBox';
import type { RegionId } from '../../components/WorldMap/ids';

/**
 * The place page (new UI): the place's hero plus its action bar, with
 * the Map option always first so it never hides behind the bar's
 * pagination. The map is the canonical WorldMap now.
 */
export function PlacePage({
    onOpenTeam,
    onOpenMissions,
    onOpenInventory,
    onBattle,
    panel,
    onPanelChange,
    discovered,
    setDiscovered,
}: {
    onOpenTeam?: (fromParty?: boolean, characterId?: string) => void;
    onOpenMissions?: (tab?: 'accepted') => void;
    // Opens the informative inventory page (the party submenu's
    // Inventory option) instead of the team page.
    onOpenInventory?: () => void;
    // Starts a queued battle when the beat has no dialogue lines to
    // consume first (message-box-less fights).
    onBattle?: (battle: PendingBattle) => void;
    // The active options panel: the place actions or the party submenu.
    // Controlled by the router so a Back from Inventory/Squad/Misiones
    // can return to the party submenu instead of the place menu.
    panel: 'place' | 'party';
    onPanelChange: (panel: 'place' | 'party') => void;
    discovered: RegionId[];
    setDiscovered: (ids: RegionId[]) => void;
}) {
    const api = useGame();
    const [view, setView] = useState<'place' | 'map'>('place');

    if (view === 'map' && api.session.hasFlag(FLAGS.MAP_UNLOCKED)) {
        return (
            <WorldMapScreen
                onBack={() => setView('place')}
                discovered={discovered}
                setDiscovered={setDiscovered}
            />
        );
    }

    // Opening the team from the party submenu tells the router to come
    // back to the submenu when the user presses Back there. The optional
    // character id preselects that card on the team page.
    const openTeam = (fromParty = false, characterId?: string) => {
        if (onOpenTeam) {
            onOpenTeam(fromParty, characterId);
            return;
        }
        api.navigate({ name: 'team' });
    };

    // The squad the party panel renders inline (the same cards as the
    // team page, so both views stay one design).
    const members = api.session.roster.activeCharacters();

    // The party bar only offers Misiones when there is an accepted mission
    // to show (the Aceptadas view would otherwise open empty).
    const hasOwnedMissions = api.session.missions.ownedMissions().length > 0;

    const place = api.currentPlace;
    const options: OptionSpec[] = [];

    // Always first: the map stays on the first page of the bar, and
    // Party right after it (the place actions fill the rest, so Party
    // never hides behind the bar's pagination). The map option only
    // exists once the captain has been bested.
    if (api.session.hasFlag(FLAGS.MAP_UNLOCKED)) {
        options.push({ id: 'map', label: 'Map', icon: ACTION_ICONS.map, sub: 'Region', onClick: () => setView('map') });
    }
    options.push({
        id: 'party',
        label: 'Party',
        icon: { symbol: 'groups', color: '#f2ca50' },
        sub: 'Squad & missions',
        onClick: () => onPanelChange('party'),
    });

    // Every active mission waiting for its fight at this place offers
    // the battle right here (the sparring matches, the boar packs...):
    // one "start the fight" option per mission. They come BEFORE the
    // place's own actions so they never fall behind the bar's
    // pagination (all three sparring matches stay on the first page).
    for (const entry of api.session.battleReadyMissionsAt(place.id)) {
        options.push({
            id: `mission_fight_${entry.missionId}`,
            label: 'Start the fight',
            icon: { symbol: 'swords', color: '#fff' },
            tone: 'danger',
            sub: entry.title,
            onClick: () => {
                api.session.startMissionBattle(entry.missionId);
                api.refresh();
                // No dialogue lines to drain the queue: consume the battle
                // here so "Start the fight" actually starts it.
                if (!api.session.messages.peek()) {
                    const battle = api.session.consumePendingBattle();
                    if (battle) onBattle?.(battle);
                }
            },
        });
    }

    const corpses = api.session.corpsesAt(place.id).length;

    if (place.menu === false) {
        // Story-only place: nothing to do except the map — unless a
        // battle left corpses behind, which still need to be picked up.
        if (corpses > 0) {
            options.push({
                id: 'look',
                label: `Look around ⚰️ ${corpses}`,
                icon: '🔍',
                onClick: () => api.navigate({ name: 'lookaround' }),
            });
        }
    } else {
        for (const action of place.actions) {
            if (action.kind === 'message') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'chat', color: 'var(--accent)' },
                    onClick: () => {
                        if (action.gold) api.team.gold += action.gold;
                        api.refresh();
                        api.showToast(action.message);
                    },
                });
            } else if (action.kind === 'fight') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'swords', color: 'var(--accent)' },
                    tone: 'danger',
                    onClick: () => api.navigate({ name: 'combat', npcId: action.npcId, placeId: place.id }),
                });
            } else if (action.kind === 'fight_group') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'swords', color: 'var(--accent)' },
                    tone: 'danger',
                    onClick: () => api.navigate({ name: 'combat', fightId: action.fightId, placeId: place.id }),
                });
            } else if (action.kind === 'interval') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'timer', color: 'var(--accent)' },
                    tone: 'danger',
                    onClick: () => api.navigate({ name: 'interval' }),
                });
            } else if (action.kind === 'shop') {
                const closed = api.session.shopClosed(action.shopId ?? '');
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: ACTION_ICONS.shop,
                    sub: 'Goods & Rations',
                    disabled: closed,
                    disabledReason: 'Closed',
                    onClick: () => api.navigate({ name: 'shop', shopId: action.shopId }),
                });
            } else if (action.kind === 'rest') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'bed', color: 'var(--accent)' },
                    onClick: () => api.rest(),
                });
            } else if (action.kind === 'train') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'fitness_center', color: 'var(--accent)' },
                    onClick: () => {
                        const result = api.session.train(action.levels);
                        api.refresh();
                        api.showToast(result.message);
                    },
                });
            } else if (action.kind === 'task') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'agriculture', color: 'var(--accent)' },
                    onClick: () => {
                        const result = api.session.completeTask(action);
                        api.refresh();
                        api.showToast(result.message);
                    },
                });
            } else if (action.kind === 'mission') {
                const completed = api.session.missions.isCompleted(action.missionId);
                options.push({
                    id: action.id,
                    label: completed ? `${action.label} ✓` : action.label,
                    icon: action.icon ?? { symbol: 'description', color: 'var(--accent)' },
                    onClick: () => {
                        if (completed) {
                            api.showToast('This mission is already completed.');
                            return;
                        }
                        const gate = api.session.missionAcceptGate(action.missionId);
                        if (!gate.ok) {
                            api.showToast(gate.reason ?? 'You cannot accept this mission.');
                            return;
                        }
                        const started = api.session.startMission(action.missionId);
                        api.refresh();
                        api.showToast(started ? 'Mission started.' : 'Could not start the mission.');
                    },
                });
            } else if (action.kind === 'mission_board') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: ACTION_ICONS.missions,
                    sub: 'The Hall',
                    onClick: () => {
                        if (onOpenMissions) {
                            onOpenMissions();
                            return;
                        }
                        api.navigate({ name: 'board' });
                    },
                });
            } else if (action.kind === 'team') {
                options.push({
                    id: action.id,
                    label: action.label,
                    icon: action.icon ?? { symbol: 'groups', color: 'var(--accent)' },
                    onClick: () => {
                        if (onOpenTeam) {
                            onOpenTeam();
                            return;
                        }
                        api.navigate({ name: 'team' });
                    },
                });
            } else if (action.kind === 'look_around') {
                // Nothing to inspect (no corpses, no leftovers): the
                // option reads disabled instead of opening an empty view.
                options.push({
                    id: action.id,
                    label: corpses > 0 ? `${action.label} ⚰️ ${corpses}` : action.label,
                    icon: ACTION_ICONS.look,
                    sub: 'Inspect',
                    disabled: corpses === 0,
                    disabledReason: 'Nothing to look around.',
                    onClick: () => api.navigate({ name: 'lookaround' }),
                });
            } else if (action.kind === 'fountain') {
                const candidates = api.session.fountainCandidates().length;
                options.push({
                    id: action.id,
                    label: candidates > 0 ? `${action.label} ♻️` : action.label,
                    icon: action.icon ?? { symbol: 'water_drop', color: 'var(--accent)' },
                    onClick: () => api.navigate({ name: 'fountain' }),
                });
            }
        }
    }

    const markers = api.session.markersAt(place.id);
    const activeHere = api.session.activeMissionsAt(place.id);

    return (
        <div className="pixel-font" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {panel === 'party' ? (
                <div className="party-squad-view">
                    <div className="squad-card">
                        <div className="squad-card-title">THE SQUAD</div>
                        {/* <div className="squad-card-text">Tap a character to open their data.</div> */}
                    </div>
                    <div className="team-grid">
                        {members.map((character) => (
                            <TeamCard
                                key={character.id}
                                character={character}
                                onClick={() => openTeam(true, character.id)}
                            />
                        ))}
                    </div>
                </div>
            ) : (
                <div className="place-view">
                    <img className="place-image" src={placeImageOf(place.image)} alt={place.name} />
                    <div className="place-caption">
                        <div className="place-card-head">
                            <div className="place-card-title">{place.name}</div>
                            {place.subtitle ? (
                                <div className="place-card-subtitle">{place.subtitle}</div>
                            ) : null}
                        </div>
                        <p className="place-card-desc">{place.description}</p>
                        {activeHere.length > 0 || markers.length > 0 ? (
                            <div style={{ marginTop: 8 }}>
                                {activeHere.map((mission) => (
                                    <div key={mission.missionId} className="pixel-label">
                                        ❗ {mission.title}
                                    </div>
                                ))}
                                {markers.length > 0 ? (
                                    <div className="pixel-label">❗ Mission here</div>
                                ) : null}
                                {activeHere.length > 0 ? (
                                    <button
                                        type="button"
                                        className="pixel-btn pixel-btn--primary"
                                        style={{ marginTop: 8 }}
                                        onClick={() => api.navigate({
                                            name: 'mission',
                                            missionId: activeHere[0].missionId,
                                        })}
                                    >
                                        Open
                                    </button>
                                ) : null}
                            </div>
                        ) : null}
                        {place.menu === false && corpses === 0 ? (
                            <div className="pixel-caption" style={{ marginTop: 8 }}>
                                There is nothing to do here.
                            </div>
                        ) : null}
                    </div>
                </div>
            )}
            {panel === 'party' ? (
                <OptionsBar
                    size="lg"
                    options={[
                        {
                            id: 'inventory',
                            label: 'Inventory',
                            icon: { symbol: 'backpack', color: '#f2ca50' },
                            sub: 'Bag & equipment',
                            onClick: () => {
                                if (onOpenInventory) {
                                    onOpenInventory();
                                    return;
                                }
                                openTeam(true);
                            },
                        },
                        {
                            id: 'missions',
                            label: 'Misiones',
                            icon: { symbol: 'assignment', color: '#f2ca50' },
                            sub: hasOwnedMissions ? 'Aceptadas' : 'No missions',
                            disabled: !hasOwnedMissions,
                            disabledReason: 'No accepted missions',
                            onClick: () => {
                                if (onOpenMissions) {
                                    onOpenMissions('accepted');
                                    return;
                                }
                                api.navigate({ name: 'board' });
                            },
                        },
                    ]}
                    back={{ label: 'Atrás', onClick: () => onPanelChange('place') }}
                />
            ) : (
                <OptionsBar options={options} size="lg" />
            )}
        </div>
    );
}
