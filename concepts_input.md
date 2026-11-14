# Travel Missions — Concept Input (Brainstorm Source)

Date: 2026-11-14
Project: `rpg-ts` (worldTest core + React UI)
Status: clarified with the product owner, ready for the second Goldfish review.

## Problem

The game has missions that are accepted and completed in one place. It has no mission type where the party travels a route and resolves events on the way. The goal is to add transport and escort missions that use the world map, the existing route data, combat, cargo, temporary parties, and a new event system.

## Core loop

1. The player accepts a mission from a notice board. Accepting costs gold up front and creates the runner immediately: the mission is **active from acceptance**, not queued as a runner-less record.
2. The runner's first step is a **place trigger at the origin**. Several accepted missions may wait at the same origin. Entering the origin fires only the FIFO head trigger; the rest stay pending. A mission in the current location therefore starts only after the player leaves and re-enters that place (or uses the explicit entry action), because entering is what fires the trigger.
3. The deadline applies only to **starting** the mission. Once the origin trigger fires and the journey begins, deadline expiry no longer matters.
4. The trigger starts the mission flow: an intro dialogue (for example a merchant), then a team-selection screen. The mission declares total slots, fixed NPCs, and slots the player fills from their own roster.
5. The temporary party enters the map. A marker animates from waypoint to waypoint. No event at the origin. One event fires at each intermediate waypoint. `onFinish` handles the destination (dialogue or nothing). A reward/loot screen always appears at the end.
6. During the route, characters heal and gain mana per waypoint. Combat, events, cargo damage/loss, and choices happen along the way.
7. At the destination the delivery is evaluated: transport uses integrity and quantity thresholds; escort is binary.

## Mission data

- `originPlaceId`: the place whose entry fires the first trigger.
- `destinationPlaceId`: the place whose arrival resolves the delivery. For now these are expected to match the assigned route's endpoints; the draft must state whether they are authored fields or derived from `routeId`.
- `slots`: total characters in the mission (e.g. 5).
- `npcs`: fixed characters provided by the mission (e.g. 3). They are contracted like the player, not hired with gold. The mission description shows them as grey icons; player-filled slots show as gold icons.
- `playerSlots`: slots the player fills from their roster (e.g. 2).
- `level`: mission level. Fixed NPCs can be generated around that level (example: two level 7 mercenaries, one level 8).
- `routeId`: assigned route. Routes are directed, use the existing waypoint/route JSON, and are the map paths between places.
- `sequence`: array of keys, one per intermediate waypoint. The array length must equal the number of intermediate waypoints, otherwise content error.
- `onStart`: optional start steps (merchant dialogue, team selection, intro events).
- `onFinish`: optional destination dialogue or other closing steps. Separate from `sequence` so a mission can have no closing event.
- `onFlee`: reprisal configuration: which event/battle and at which location.
- `acceptCost`: gold paid to accept.
- `rewards`: three literal gold values: perfect, good, bad. Failed = 0.
- Cargo definition: type, quantity, integrity, and, for escort, the escort `Character` definitions.

## Sequence keys

The sequence is authored, not rolled. Outside missions, normal travel rolls its own encounter bag; that is a separate system.

Keys:
- `"nada"`: nothing happens.
- `"commun"`: draw from the common event marble bag. Common events are repeatable.
- `"raro"`: draw from the rare event marble bag. Rare events are unique and non-repeatable; new rare bags/events unlock through progression (missions completed, jobs, dates, etc.).
- `"batalla"`: draw a battle from the battle marble bag.
- `"batalla_${id}"`: fixed battle.
- `"dialog_${id}"`: fixed dialogue.

Bags have their own chance of producing nothing. If a bag produces nothing, the waypoint simply advances.

Rare bag refresh: the daily step is the proposed moment to recalculate which rare events/bags are available. This needs review.

## Events

Events are dialogue trees with decisions. Decisions can change the mission (cargo integrity/quantity, temporary party, gold, items), start combats, or apply temporary effects. Conditions look only at the temporary mission party, including NPCs and escorted characters.

- An option whose requirement is not met is shown disabled; the player sees the requirement.
- Requirement examples: 3 soldiers, 2 mages, a thief at level 6, item X, a character that knows `Dispell`.
- Skills do not apply their combat effect outside combat. The check is: does a character in the temporary party know the skill and have enough mana to cast it now? If yes, the option passes. Mana consumption still needs to be nailed down.
- The player may be sent to the character page to pick a qualifying character, with a filter such as "Has Skill = Dispell".
- Temporary effects: an archer can lure a creature away and return after one event; an injured worker is disabled for fights/events for a time.

Example events given by the product owner:
1. Bandit toll: negotiate with gold, negotiate with cargo, fight, intimidate (needs 3 soldiers).
2. Creature blocks the road: flee (lose cargo), fight, drive off with magic (needs 2 mages), lure with bait (needs an archer, who returns after one event).
3. Travelers ask for help: trade resources, nothing.
4. Shortcut: skip waypoints, or do not.
5. Traveling merchants: shop, rob them (needs a level 6 thief), fight (hard, good loot).
6. Broken wheel: lose cargo, or nothing if the party has item X.
7. Heavy rain: lose integrity.
8. A caravan animal gets sick: lose cargo, or nothing with item X, or nothing with `Dispell`.
9. A worker is injured: temporarily disabled for fights/events.

## Cargo and delivery

### Transport
- `integrity`: 0–100, starts at 100.
- `quantity`: 0–X, starts at X.
- Perfect: integrity > 90 and quantity = X. Reward = perfect value.
- Good: integrity > 70 and quantity > 80% X. Reward = good value.
- Deficient: integrity > 50 OR quantity > 50%. Reward = bad value.
- Failed: integrity < 50 OR quantity < 50%. No reward, mission failed.
- Paying to accept is not refunded.
- Goods are mission-owned data. If the player flees or fails, the goods are lost; accepting the mission again recreates them.

### Escort
- The cargo is a set of real `Character` objects. They join the temporary party, occupy the back row by default, can be hit and healed, and can die.
- If any escorted character dies, the mission fails.
- If all arrive alive, it is a good delivery. The product owner describes escort as binary, so the perfect tier is not used for now.

## Combat and resources

- Temporary party size example: 5 = 3 NPCs + 2 player characters.
- Player characters enter with their equipment and keep it for the whole mission. Everything persists afterwards: level/XP, fatigue, consumables, equipment changes, loot. HP is the exception: it resets when a mission starts and when it ends. HP only matters during the mission.
- Escort characters and NPC mercenaries are mission data and disappear when the mission ends, fails, or is abandoned. Accepting again recreates them.
- If all temporary party members are defeated, the mission fails.
- If the 3 NPCs faint but the player-controlled characters win, the mission continues; NPCs recover at the next waypoint.
- If the 2 player characters faint but the NPCs win, the mission continues; player characters revive after the battle and regain a percentage of HP.
- After each waypoint jump, caravan characters heal 10% HP and gain 2 mana by default. These two values live on the player character because future permanent rewards increase them.
- Battles start with current HP and mana.
- A character without enough mana cannot use a skill in an event.

## Fleeing

- Fleeing from a mission battle counts as fleeing the mission.
- The mission map has its own top menu: only “flee” is available. Confirming it shows a popup warning that the player will be considered a thief.
- On flee: mission cancels, the player is moved to the origin location, and a reprisal event is placed in a location defined by the mission's `onFlee`.
- The reprisal event is consumed when it fires; it is not recurring. Example: at Lord's Farm, a dialogue (“You deserted the transport!”), then a battle.
- Win: XP and gold.
- Lose: player is moved to the origin and a modal says 200 gold was stolen (gold floors at 0).
- The reprisal event uses a dialogue `id` and a battle; the mission defines the place.

## Outside-mission travel

Normal travel between places rolls a bag: 5% rare, 20% common, 75% nothing. This is separate from mission sequences. Rare bag contents unlock through progression; the daily step is the proposed refresh point.

## Existing codebase hooks

These are starting points, not implementation decisions:
- `worldTest/core/session.ts` (`WorldSession`) is the orchestrator; it already delegates shop, fainting, jobs, and save to services.
- `worldTest/core/missions` has `Mission`, `MissionRunner`, `MissionManager`. Current step kinds are dialogue, task, hunt, wait_battle, reward, travel. There is no travel-mission runtime.
- `worldTest/web/src/components/WorldMap` renders the map and place markers; the route JSON, parser and route graph currently live in the web layer. Routes are drawn only by `MapEditorScreen`, not by the game map.
- `worldTest/core/random/marbleBag.ts` has weighted bags, nested bags, refill, and injectable RNG.
- `worldTest/web/src/...` dialogue and `CHATS` have lines, choices, and story effects; there is no condition/effect vocabulary for a temporary mission party.
- Combat uses `HybridCombat`/`IntervalCombat`; `finishCombat` accepts explicit `participants`/`fighters`, which may fit a temporary party.
- Save/load must persist active runners, per-place trigger FIFO order, active run state, cargo, temporary party, sequence position, start deadline, and pending reprisal events.
- The mission board, accept/cancel actions, arrival events and an end-of-fight reward modal already exist. A standalone travel-mission flow, team-selection screen, route-marker layer and skill-filtered character picker do not.

## Open questions for reviewers

- When an entry fires a mission trigger and the place also has a normal arrival event, which one runs? Is "only one event per entry" a global rule for every place event, or does the mission trigger have priority while the normal arrival event can still run?
- How to model the travel-mission runtime without turning `WorldSession` back into a god object.
- Whether a mission's sequence should be validated at content load and how errors surface.
- How the temporary party interacts with save/load, equipment snapshots, companion roster, and the existing faint system.
- How to represent event conditions/effects so they are data-driven and do not require a new interpreter per event.
- How to handle rare-bag refresh on the daily step without making rare events farmable or missable forever.
- How to make the flee/reprisal flow robust if the player never visits the reprisal location.
- How to scale battle-bag difficulty for mission level and party composition.
- How to keep the map marker animation deterministic and testable without coupling the mission runtime to React.
- How to show disabled options with requirements without leaking hidden content.
- How to handle the mission top menu, inability to save mid-mission, or save-scumming.
