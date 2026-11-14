# Travel Missions — Final Concept (Third Goldfish Pass)

Date: 2026-11-14
Project: `rpg-ts` (worldTest core + React UI)
Status: product-owner decisions consolidated; review this version only.

## Overview

Add transport and escort missions that play on the world map. The player accepts
a mission at a notice board and pays up front. The mission waits at its origin.
Entering the origin with that mission as the FIFO head starts a gauntlet: intro,
team selection, then a locked route that cannot be left except by fleeing. The
mission remains in “Misiones” during the gauntlet and closes when the gauntlet
ends.

Transport cargo has integrity and quantity and is graded at the destination.
Escort cargo is a set of ephemeral `Character`s that travel in the party, can be
hit and healed, and fail the mission if any dies. The temporary party is a
`MissionParty`, not a second `Team`: it references real player characters and
owns ephemeral mission characters. Player characters keep XP, level, equipment,
consumables and fatigue; HP is mission-scoped. The final reward view is the same
component and payload as the battle reward view.

## Lifecycle

Three states only:

- `accepted`: paid, visible in “Misiones”, waiting at the origin. Start deadline
  active.
- `running`: origin trigger fired, intro/team selection done, gauntlet started.
  Mission stays in the list. No exit except flee.
- `finished`: delivery, failure, flee or wipe. Mission leaves the list.

No armed/multi-phase mission machine. The gauntlet has a cursor, current event,
party, cargo and temporary effects; those are run state, not mission steps.

The start deadline matters only while `accepted`. Once triggered it no longer
matters; a run may outlive it.

## Entry and triggers

- A place can have several pending mission triggers. One entry executes only the
  FIFO head; the rest stay pending.
- If a mission trigger fires, the place’s normal `arrival` event does not fire.
  One event per entry.
- Only real travel or an explicit player entry counts. Forced placements —
  mission end, flee return, defeat, load — never fire triggers.
- Finishing a gauntlet at the destination places the player there without
  firing that destination’s triggers.
- Same-place re-entry has no day cost; the player can leave and return normally,
  or the UI can offer a true entry action that does not advance a day.

## Mission party

- Mission declares total slots, fixed NPCs and player-filled slots. Description
  shows fixed NPCs as grey icons and player slots as gold icons.
- A mission can be accepted and started with fewer player characters than the
  player slots; fixed NPCs are always present.
- `MissionParty`: ordered members with owner `player | missionNpc | escort`, no
  gold, no inventory.
- Player members reference the real `Character` objects. They are marked
  `onMission`, unavailable elsewhere while the gauntlet runs, and return after.
  They keep XP, level, equipment, consumables and fatigue.
- Mission NPCs and escorts are ephemeral and recreated on re-accept. They
  disappear when the run ends. Mission NPCs keep a fixed level; only player
  characters progress.
- HP is mission-scoped: resets when the mission starts and ends. Outside missions
  the player is not forced to heal between missions.

## Combat and recovery

- Battles start with current mission HP and mana.
- Downed player character: revives at 25% max HP after the battle.
- Downed mission NPC: revives at 25% at the next waypoint.
- Alive character: heals 10% max HP and gains 2 mana at each waypoint. These two
  values live on the player character so future permanent rewards can increase
  them.
- If every member of the temporary party is down, the mission fails.
- Any escort death fails the mission immediately; escorts do not become world
  corpses.
- Mission characters never enter the world roster, faint registry, corpses,
  shared inventory or world save.
- Mission battles do not pay world gold/loot, do not record world encounter
  victories, and do not run the world post-battle rest.

## Cargo and delivery

Transport:

- integrity: 0–100, starts at 100, capped.
- quantity: 0–X, starts at X, capped.
- Ordered first-match ladder, percentages rounded up:
  1. failed: integrity < 50 OR quantity < 50%;
  2. perfect: integrity ≥ 90 AND quantity = X;
  3. good: integrity ≥ 70 AND quantity ≥ 80% of X;
  4. deficient: otherwise (integrity ≥ 50 or quantity ≥ 50%).
- Rewards are three literal gold values per mission (perfect, good, bad);
  failed = 0.
- Accept cost paid up front, not refunded.
- Goods are mission-owned: lost on flee/failure, recreated on re-accept.

Escort:

- Cargo is ephemeral `Character`s; they join the party, default to back row, can
  be hit and healed.
- Any dead escort = mission failed.
- All alive = good delivery; escort is binary and does not use perfect/bad.

## Events

- Dialogue trees with choices. Options whose requirements are not met are shown
  disabled with requirement text.
- Requirements look only at the temporary party, including NPCs and escorts.
  Item requirements read the player's shared inventory.
- Item requirements have two kinds: possession only, or possession plus
  consumption when chosen.
- Party requirements include class/job counts (3 soldiers, 2 mages), job or
  character level, skill knowledge, and items.
- Skills do not apply their combat effect outside combat. A skill check asks
  whether a qualifying character exists and, if mana is used, whether they can
  pay it. Mana rules remain open.
- Effects can modify cargo integrity/quantity, gold, items, party availability,
  start battles, or skip waypoints. Temporary effects are run state measured in
  fired events, not combat statuses.
- Sequence keys are authored, one per intermediate waypoint: `nada`, `commun`,
  `raro`, `batalla`, `batalla_<id>`, `dialog_<id>`.
- Common events repeatable; rare unique/non-repeatable; rare pool expands with
  progression. Bags can produce nothing. Daily step is the proposed rare refresh
  point, but no daily tick exists.
- Outside missions, normal travel rolls 5% rare / 20% common / 75% nothing.

## Flee and reprisal

- Fleeing a mission battle or choosing flee in the mission top menu cancels the
  mission.
- Warning modal: the player will be considered a thief.
- Player moved to origin (forced placement, no trigger); cargo and escorts lost;
  temporary party disbands.
- One-shot reprisal event at a mission-defined location; consumed when fired.
- Example: dialogue accusation, then battle; win = XP/gold, lose = 200 gold
  stolen (floored at 0), player returned to origin.
- Reprisal outlives the cancelled mission and must be persisted.

## Rewards and persistence

- Final reward view reuses exactly the battle reward component and payload.
- No character XP. Every mission grants 60 Job XP to the whole guild: every
  owned character, including unavailable ones once that state exists.
- Path loot is separate from mission rewards and goes to the shared inventory.
- No saving during the gauntlet. It is a web page; a reload loses the unsaved
  run. No autosave or mid-run save state for v1.
- Manual saves before the run need to represent accepted missions only if that
  persistence is kept; otherwise accepted travel missions are in-memory for v1.

## Goals

- Transport and escort missions with accepted/running/finished lifecycle.
- One trigger per entry, FIFO head; forced moves never trigger.
- MissionParty with real player references and ephemeral NPCs/escorts.
- Route gauntlet with one event per intermediate waypoint, authored sequence.
- Cargo integrity/quantity, delivery ladder, binary escort.
- 60 guild Job XP, no character XP, shared battle reward view.
- Flee, origin return, one-shot reprisal.
- Recovery rules, 25% revive, mission-scoped HP.
- Outside-travel encounter roll.

## Non-goals for v1

- Mid-run saving or autosave.
- Multiple concurrent travel runs.
- Generated battle scaling beyond authored battle-bag entries.
- Map marker animation and map polish.

## Open questions

1. Exact intro/team-selection order and abort behavior.
2. Whether skill checks consume mana and how mission-local mana works.
3. Outcome matrix for partial defeat, escort death timing, wipe and delivery
   failure; reward-screen contents per outcome.
4. Cargo per-event deltas, integrity budget per route, perfect reachability.
5. Reprisal payload/placement/expiry and never-visited policy.
6. Rare bags, daily refresh and outside-travel roll.
7. Content schema and validation errors.
8. Whether accepted missions are persisted in manual saves for v1.

## Codebase facts

- `WorldSession` is the orchestrator; it delegates shop, fainting, jobs and save.
- `MissionRunner` starts at step 0 in its constructor; `MissionManager` keys
  runners by mission id; arrival outcomes are broadcast to every runner.
- `travel()` is the only entry path, advances a day, runs expiry before arrival
  and can travel to the current place.
- `buildHybridCombat` hard-codes `session.team`; `finishCombat` pays world
  XP/gold/loot, faints participants and fully rests.
- Route JSON, parser and graph live in `worldTest/web`; core cannot import them.
- `SAVE_VERSION` is exact-match and throws on mismatch; `MissionSnapshot` has no
  cargo, crew, trigger order or run cursor.
- Mission rewards are paid only in `finishCombat`’s win branch.
- `MarbleBag` has no snapshot/restore; `dispel` has no mana cost.
