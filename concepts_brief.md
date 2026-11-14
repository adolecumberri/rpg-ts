# Travel Missions

* **Author:** Product owner concept, synthesized by the Lead
* **Date:** 2026-11-14
* **Status:** product owner signed V1 completo on 2026-11-14 (transport + escort + flee/reprisal + bags + outside roll); third Goldfish pass in `goldfish_review_report.md`

## Review status

Two full Goldfish passes ran with six fresh-context reviewers each. The second
pass reviewed the earlier "active runner with a place trigger" wording. After
that pass the product owner simplified the lifecycle again (no armed state, no
mid-run saving) and settled several economy and reward rules. Those final
decisions have **not** been through a third Goldfish pass.

The durable risks from both passes are kept below; the ones invalidated by the
simplification are removed.

## Overview

Travel Missions add transport and escort missions that play on the world map.
The player accepts a mission at a notice board and pays up front. The mission
appears in the “Missions” list and waits at its origin place. Entering that
place with the mission as the FIFO head starts a gauntlet: an intro/dialogue,
team selection, then a locked route the player cannot leave except by fleeing.
The mission remains in “Missions” while the gauntlet runs. When the gauntlet
ends, the mission ends and leaves the list.

Transport cargo has integrity and quantity and is graded at the destination.
Escort cargo is a set of ephemeral `Character`s that travel in the party, can be
hit and healed, and fail the mission if any of them dies. The temporary party is
a `MissionParty`, not a second `Team`: it references the real player characters
and owns the ephemeral NPCs/escorts. Player characters keep XP, level,
equipment, consumables and fatigue; their HP is mission-scoped. The reward screen
is the same component and payload as the battle reward screen.

The feature is still large. The main implementation risks are: the current
runner starts at acceptance instead of waiting, entry is only a side effect of
`travel()`, the battle pipeline cannot field the temporary party, route data is
web-owned, and mission rewards currently only pay inside a won battle.

## Confirmed rules

### Lifecycle

- A mission has only three useful states: `accepted`, `running`, `finished`.
- `accepted`: paid, visible in the mission list, waiting at its origin. The
  start deadline is active.
- `running`: entered the origin, trigger fired, intro/dialogue and team
  selection happened, gauntlet started. The mission stays in the list. There is
  no exit except fleeing.
- `finished`: delivery, failure, flee or wipe. The mission leaves the list.
- No `armed`/multi-phase mission machine. The gauntlet has its own cursor,
  current event, party, cargo and temporary effects; those are run state, not
  mission steps.
- The start deadline only matters while `accepted`. Once the trigger fires, it
  no longer matters; a run may outlive the deadline.

### Entry and triggers

- A place can hold several pending mission triggers. One entry executes only
  the FIFO head; the rest stay pending.
- If a mission trigger fires, the place's normal `arrival` event does not also
  fire. One event per entry.
- Only real travel or an explicit player entry counts. Forced placements —
  mission end, flee return, defeat, load — never fire triggers.
- Finishing a gauntlet at the destination places the player there without
  firing that destination's triggers.
- There is no explicit “enter same place” day cost; the player must leave and
  re-enter normally, or the UI can offer a true entry action that never advances
  a day.

### Team and party

- A mission declares total slots, fixed NPCs and player-filled slots. The
  description shows fixed NPCs as grey icons and player slots as gold icons.
- Missions can be accepted and started with fewer player characters than the
  player slots; fixed NPCs are always present.
- The temporary party is a `MissionParty`: ordered members with owner
  `player | missionNpc | escort`, no gold, no inventory.
- Player members are references to the real `Character` objects. They are marked
  `onMission`, unavailable elsewhere while the gauntlet runs, and return
  afterwards. They keep XP, level, equipment, consumables and fatigue.
- Mission NPCs and escorts are ephemeral, recreated when the mission is accepted
  again. They disappear when the run ends.
- Mission NPCs keep a fixed level; only player characters progress. Path battle
  XP goes to player characters; mission NPCs do not persist it.
- HP is mission-scoped: it resets when the mission starts and ends. Outside
  missions the player is not forced to heal between missions.

### Combat and recovery

- Battles start with current mission HP and mana.
- A downed player character revives at 25% max HP after the battle.
- A downed mission NPC revives at 25% at the next waypoint.
- Alive characters heal 10% max HP and gain 2 mana at each waypoint. These two
  values live on the player character so future permanent rewards can raise
  them.
- If every member of the temporary party is down, the mission fails.
- Escort characters dying fail the mission immediately; they do not become
  world corpses.
- Mission-owned characters never enter the world roster, faint registry,
  corpses, shared inventory or world save.
- Mission battles do not pay world gold/loot or record world encounter
  victories, and do not run the world post-battle rest.

### Cargo and delivery

Transport:

- `integrity`: 0–100, starts at 100, capped.
- `quantity`: 0–X, starts at X, capped.
- Ordered first-match ladder, percentages rounded up:
  1. failed: integrity < 50 **or** quantity < 50%;
  2. perfect: integrity ≥ 90 **and** quantity = X;
  3. good: integrity ≥ 70 **and** quantity ≥ 80% of X;
  4. deficient: otherwise (integrity ≥ 50 or quantity ≥ 50%).
- Rewards are three literal gold values per mission (perfect, good, bad);
  failed = 0.
- Accept cost is paid up front and is not refunded.
- Goods are mission-owned: lost on flee/failure and recreated on re-accept.

Escort:

- Cargo is a set of ephemeral `Character`s; they join the temporary party,
  default to the back row, can be hit and healed.
- Any dead escort = mission failed.
- All alive = good delivery; escort is binary and does not use perfect/bad.

### Events

- Events are dialogue trees with choices. Options whose requirements are not
  met are shown disabled with the requirement text.
- Requirements look only at the temporary party, including NPCs and escorts;
  item requirements read the player's shared inventory.
- Item requirements have two kinds: possession only, or possession plus
  consumption when chosen.
- Party requirements include class/job counts (3 soldiers, 2 mages), job or
  character level, skill knowledge, and items.
- Skills do not apply their combat effect outside combat. A skill check asks
  whether a qualifying character is present and, if mana is used, whether they
  can pay it; mana rules are still open.
- Effects can modify cargo integrity/quantity, gold, items, party availability,
  start battles, or skip waypoints. Temporary effects are run state measured in
  fired events, not combat statuses.
- Sequence keys are authored, one per intermediate waypoint:
  `nada`, `commun`, `raro`, `batalla`, `batalla_<id>`, `dialog_<id>`.
- Common events repeatable; rare events unique/non-repeatable; rare pool
  expands with progression. Bags can produce nothing. The daily step is the
  proposed rare-refresh point, but no daily tick exists yet.
- Outside missions, normal travel independently rolls 5% rare / 20% common /
  75% nothing.

### Flee and reprisal

- Fleeing a mission battle or choosing flee in the mission top menu cancels the
  mission.
- A warning modal states the player will be considered a thief.
- The player is moved to the origin (forced placement, no trigger), cargo and
  escorts are lost, the temporary party disbands.
- A one-shot reprisal event is placed at a mission-defined location. It is
  consumed when fired, not recurring.
- Example reprisal: dialogue accusations, then battle; win = XP/gold, lose = 200
  gold stolen (floored at 0), player returned to origin.
- The reprisal event outlives the cancelled mission and must be persisted.

### Rewards and persistence

- The end-of-mission reward view is exactly the same component and payload as
  the battle reward view.
- The mission grants no character XP. It grants 60 Job XP to the whole guild:
  every owned character, including unavailable ones once that state exists.
- Path loot is separate from mission rewards and goes to the shared inventory.
- No saving during the gauntlet. It is a web page; if the player reloads, the
  unsaved run is lost. No autosave or mid-run save state is required for v1.
- Manual saves before the run still need to represent accepted missions if that
  persistence is kept; otherwise accepted travel missions are in-memory only for
  v1.

## Remaining risks (from the two Goldfish passes)

### 🔴 Blockers

**1. The current runner starts at acceptance.** `MissionRunner` calls
`enter(step0)` in its constructor; `activateMission` plays the first dialogue.
The new `accepted` state needs a runner that exists but has not entered step 0.
Add one `beginAtOrigin()` transition and ensure accepted instances are invisible
to `reportArrival`, markers, travel whitelists and unit spawning. Do not build a
multi-phase mission machine; a boolean/status is enough.

**2. Entry is not a first-class operation.** `travel()` owns day advance, corpse
expiry, deadline checks, arrival reporting and story evaluation; same-place
travel is legal and costs a day; forced moves do not distinguish themselves.
Add one `enterPlace(placeId, source)` for real travel/explicit entry and a
separate `placeAt(placeId, cause)` for forced placements. Resolve trigger,
then arrival, then story, then deadline expiry, in one transaction.

**3. Trigger FIFO and instance identity are not stored.**
`MissionManager` keys runners by mission id, so order is incidental `Map`
insertion order. Persist an acceptance sequence and key instances by
`instanceId`; derive the per-place FIFO by sorting accepted instances. Archive
resolved instances so repeatable missions can be accepted again.

**4. Deadline arithmetic is unreachable and expiry mutates the world.**
A mission accepted at its origin cannot start until the player leaves and
returns, which costs at least two days. Short deadlines would expire before the
trigger. Expiry deletes the runner without reverting NPC moves or unit spawns.
Count the start deadline only while `accepted`; clear it on trigger; run expiry
through the same teardown as failure.

**5. Combat and settlement are hard-wired to the world team.**
`buildHybridCombat` has no party injection; `finishCombat` pays world XP, gold,
loot, encounter counters, faints and full rest. A `MissionParty` and a mission
settlement policy are prerequisites, not polish. Mission-owned characters must
never touch the roster, faint registry or shared inventory.

**6. Delivery payout and the reward path do not exist outside a won battle.**
Mission gold is paid only in `finishCombat`'s victory branch. A destination
delivery must settle outside combat and call the same reward component; failed,
fled, wiped and escort-dead outcomes also need an explicit outcome-to-screen
map.

**7. Route data is web-owned and route ids are unstable.** Core content cannot
validate `routeId`, sequence length, direction or endpoints. Move the pure route
data/graph into core with stable ids; key events by waypoint id; validate at
content load.

**8. Event requirements/effects and the mana model do not exist.** Story
conditions are flag/mission/day only; dialogue choices have no requirements.
Mana is refilled to 20 at battle start and zeroed after battle, so a mana gate
is void. Decide ownership-only skill checks or mission-local mana.

**9. Mission death and the world faint model conflict.** `faintFallen` turns any
downed non-player into a world corpse and eventually a permanent death.
Mission battles need a casualty policy that keeps mission characters out of the
registry and implements revive-at-25%.

### 🟡 Majors

- Trigger-versus-arrival precedence and one-event-per-entry need one explicit
  entry pipeline (the product owner has decided the rule; the code has none).
- Team selection needs eligibility, underfilled parties, abort behavior and
  whether other UI can access selected characters.
- Fixed NPCs need authored definitions; generated NPCs need deterministic ids
  and levels.
- Cargo needs a schema (`type`, `maxQuantity`, integrity bounds, clamps) and
  per-event deltas.
- The delivery ladder is fixed, but the integrity budget per route is not; a
  10-waypoint route with fixed losses may make perfect unreachable.
- Bags/rare uniqueness/daily refresh/outside-travel roll have no persistence or
  daily hook. They can ship after the core loop.
- Reprisal needs a persisted owner, payload, placement, precedence, expiry and a
  rule for players who never visit it.
- The reward modal must be reused, and inventory-full behavior must be stated.
- Repeatable missions cannot currently be re-accepted because completed runners
  are never archived.
- Days, deadlines and rare refresh need one ordered `advanceDay()`.
- UI needs a mission flow view, save gating, mission top menu, team selection,
  character picker and map route/marker layer.
- Battle-bag battles need a materialized fight definition for the combat screen.
- Story evaluation and the beat driver can interfere with a running gauntlet.
- The 60 Job XP rule changes all missions from active-team-only to whole-guild;
  existing `applyMissionPayouts` must be updated and tested.

### 🟢 Nits

- Use a discriminated sequence key union; avoid prefix parsing.
- Reuse `commission`, derive player slots, pick one reward shape.
- Define rounding/clamps in the cargo table.
- Correct the stale hook list (board/reward modal exist; route rendering does
  not).
- Show requirement hints only after partial satisfaction if content leaks matter.
- Keep marker animation a pure function of route plan and cursor.

## Goals vs. Non-Goals

**In scope:**

- Transport and escort missions with accepted/running/finished lifecycle.
- One trigger per entry, FIFO head; forced moves never trigger.
- MissionParty with real player references and ephemeral NPCs/escorts.
- Route gauntlet with one event per waypoint, authored sequence.
- Cargo integrity/quantity, delivery ladder, binary escort.
- 60 guild Job XP, no character XP, shared battle reward component.
- Flee, origin return, one-shot reprisal.
- HP/mana recovery rules, revive at 25%, mission-scoped HP.
- Outside-travel encounter roll.

**Not in v1:**

- Mid-run saving or autosave.
- Escort missions, rare bags/daily refresh, outside-travel roll.
- Event conditions/effects beyond a minimal set, character picker.
- Flee/reprisal, shortcuts, generated battle scaling.
- Marker animation/map polish.
- Multiple concurrent runs.

## Alternatives Weighed

- **`MissionParty` vs a second `Team`.** A second `Team` duplicates gold and
  inventory ownership. `MissionParty` is a pure ordered crew.
- **Accepted/running booleans vs a phase machine.** The owner rejected a
  30-phase model. Two statuses plus a gauntlet cursor are enough.
- **Entry command vs reusing `travel()`.** Reusing `travel()` forces day and
  arrival side effects; a separate `enterPlace`/`placeAt` boundary is required.
- **Routes in core vs web.** Core ownership is the only way to validate content.
- **Mission-scope effects vs story effects.** Story effects are global and
  save-visible; mission effects need party/cargo scope.
- **Additive save fields vs version bump.** No mid-run save is required; any
  accepted-state persistence should stay additive and optional.
- **Absolute threshold ladder vs outcome count.** The ladder is fixed; the
  remaining question is the per-route damage budget.

## Key Decisions & Staging for Next Steps

**All confirmed by the product owner:**

- Three lifecycle states: accepted, running, finished; no armed model.
- One entry fires the FIFO head trigger; normal arrival is skipped when a
  trigger fires; forced placements never trigger.
- Mission stays in “Misiones” for the whole gauntlet.
- Underfilled player slots are allowed.
- MissionParty references real player characters; NPCs/ephemeral escorts are
  mission-owned; NPCs keep a fixed level.
- Player XP/equipment/fatigue persist; HP is mission-scoped.
- Downed PJ revives at 25%; downed NPC revives at 25% next waypoint; alive heal
  10% HP and gain 2 mana per waypoint.
- Any dead escort fails the mission; all alive = good delivery.
- Delivery ladder as specified.
- No character XP; 60 Job XP to the whole guild for all missions.
- Mission reward screen reuses the battle reward component/payload.
- Path loot is separate from mission rewards.
- Flee cancels, returns to origin, loses cargo/escorts, creates one-shot
  reprisal; win = XP/gold, lose = 200 gold theft.
- No saving during the gauntlet; reload loses unsaved progress.
- Item requirements can be possession-only or consume the item.

**Still open before implementation:**

1. `onStart`/intro/team selection exact order and team-selection abort.
2. Whether skill checks consume mana and how mission-local mana works.
3. Outcome matrix for battle losses, escort death timing, wipe and delivery
   failure; what the reward screen shows for each.
4. Cargo per-event deltas, integrity budget per route, and perfect reachability.
5. Reprisal payload/placement/expiry and what happens if never visited.
6. Rare bags, daily refresh and outside-travel roll design (can be deferred).
7. Content authoring schema and validation errors.
8. Whether accepted missions are persisted in manual saves for v1.

**Suggested first slice:**

- One transport mission from `camp` to `north settlement`, one waypoint, one
  authored NPC, one player character, fixed cargo, fixed battle, three tiers.
- Accepted state shown in the mission list; one trigger head at camp; forced
  placements do not trigger.
- MissionParty + mission settlement: no world XP/gold/loot/faints/rest; player
  HP/mana carried; 25% revive; 10%/+2 recovery.
- Delivery ladder, 60 guild Job XP, same reward component.
- No saving during the run; test reload behavior explicitly if accepted-state
  persistence is in scope.
- Defer escort, bags, event conditions, flee/reprisal, animation.
