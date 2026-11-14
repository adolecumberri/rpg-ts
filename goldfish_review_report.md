# Goldfish Review Report — Travel Missions

**Target:** `concepts_final.md`
**Pass:** third / final brainstorm pass
**Date:** 2026-11-14

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-codebase-details` | completed |
| `egm-zoom-out` | completed |
| `egm-comprehension` | completed |
| `egm-implementation-readiness` | completed |
| `egm-structural` | completed |

Raw findings: **44 Blocker, 63 Major, 37 Nit**. Overlap is heavy. The report
below is deduplicated into **9 Blockers, 13 Majors, 7 Nits**.

## Verdict

The concept is clearer on the player loop, but **not implementation-ready**.
The owner has now signed the v1 scope: **full feature** — transport, escort,
flee/reprisal, rare bags/daily refresh and the outside-travel roll are all v1.
The earlier scope contradiction is resolved; the remaining blockers are the
lifecycle gap, entry/trigger ordering, instance identity, mission party combat,
settlement/reward reuse, save policy, event/mana rules and route ownership.

The second recurring objection is that the simplified three-state lifecycle
still has a hole between "entry trigger fired" and "gauntlet running": intro and
team selection happen somewhere in that gap, with no defined state, abort
behavior, or trigger consumption rule.

## 🔴 Blockers

### 1. V1 scope is now signed as the full feature
The owner chose **V1 completo**: transport, escort, flee/reprisal, rare bags,
daily refresh and the outside-travel roll are all in scope. The body is the v1
contract; remove the old non-goal lines. The remaining scope risk is scheduling:
this is a large v1 and the other blockers below must be closed in dependency
order, not all at once.

### 2. The lifecycle has no pre-start state
`running` is defined as "trigger fired, intro/team selection done, gauntlet
started". Nothing defines the mission while the intro or team selection is open.
Aborting team selection can replay the intro, consume the trigger without
starting, or leave a runner with no exit. The current UI also offers cancel,
which is not one of the three states.

**Recommendation:** transition accepted → running atomically at the trigger,
and make intro/team selection `run.preStart` state inside `running`. Give abort
one outcome (cancel/abandon with forced origin return) or forbid abort. Define
whether cancel is allowed while accepted.

### 3. Entry, trigger and deadline ordering are not one transaction
The concept says one trigger per entry, trigger suppresses arrival, forced moves
never trigger, and the deadline only matters while accepted. The code has no
entry command; `travel()` advances a day, expires deadlines before arrival,
broadcasts to every runner, and allows travel to the current place. The
"explicit entry action" is optional, so accept-at-origin can require two days
and expire before it starts.

**Recommendation:** one `enterPlace(placeId, source)` plus `placeAt(...)` for
forced placement. Resolve trigger before deadline expiry; same-place explicit
entry costs no day; forced placements run no trigger or arrival. Publish the
entry precedence.

### 4. Instance identity and FIFO have no persistence model
Runners are keyed by mission id; FIFO is incidental Map order. Re-accepting a
repeatable mission keeps the old position or is hidden forever because completed
runners are never archived. There is no instance id or accepted order.

**Recommendation:** `MissionInstance { instanceId, missionId, status,
acceptedSeq, originPlaceId, deadlineDay }`; FIFO is a sorted projection of
accepted instances, not a second queue; archive resolved instances and key
re-acceptance by a new instance id.

### 5. The temporary party cannot enter combat, and settlement is world-shaped
`buildHybridCombat` hard-codes `session.team`; `finishCombat` pays world XP,
gold and loot, records encounter victories, registers downed mission NPCs as
world corpses, and full-rests. Mission characters are neither team nor roster
members. No mission settlement entry point exists.

**Recommendation:** explicit `party` injection into combat setup and a separate
`settleMissionBattle`/`settleMissionDelivery` path. Mission-owned characters
never touch roster, faint registry, corpses, shared inventory or save. One
mission settlement mode must skip world XP/gold/loot/encounter/rest/faints.

### 6. There is no reusable battle reward component, and delivery payout has no
code path
The battle reward “component” is inline JSX inside `CombatScreen`; the payload
is battle-shaped and has no delivery grade, cargo, or guild Job XP. Mission gold
is only paid in `finishCombat`'s win branch. A destination delivery outside a
battle pays nothing today.

**Recommendation:** extract `RewardModal` + `RewardSummary` (gold, items, job
level-ups, optional battle rows) first. Add `settleMissionDelivery` for grade,
tier gold, 60 guild Job XP, and the same modal. Define the outcome-to-modal map.

### 7. Save/reload policy is undecided and accepted missions are already
persisted
`MissionManager.serialize()` writes every runner. The concept says no mid-run
save but leaves accepted persistence open. If accepted missions are in-memory, a
reload deletes a paid mission. If a running mission is serialized, restore
resurrects a half-run gauntlet. `SAVE_VERSION` is an exact-match throw.

**Recommendation:** keep accepted instances in additive optional save state,
never persist running instances; add `canSave()` and block manual save during a
run; define the reload downgrade (running → accepted with cargo reset) or state
that unsaved runs are lost.

### 8. Event, sequence and mana rules are not implementable
`StoryCondition` knows only flags/mission/day; `DialogueChoice` has no
requirements; there is no cargo/party effect vocabulary. Mana is reset to 20 at
every battle start and zeroed after, so "current mana" and "+2 per waypoint" are
dead. The sequence key grammar and bag/rarity semantics remain undefined.

**Recommendation:** separate mission-scope `Requirement`/`Effect` unions; one
authored event per waypoint in v1 (no RNG); decide ownership-only skill checks
or mission-local mana. Define temporary-effect duration, item/gold scope, and
sequence key typing.

### 9. Route/content ownership and validation are unresolved
Routes, parser and graph live in web; core content cannot import them, so
`routeId`, direction, endpoints and `sequence.length` cannot be validated.
Route ids are editor counters and can be reused after edits.

**Recommendation:** move route topology and pure graph into core with stable
authored ids; key sequence entries by waypoint id; validate at content load and
return a content issue list. Keep coordinates/pixels in web.

## 🟡 Majors

1. **Outcome/casualty matrix missing.** Wipe check vs 25% revive order, escort
   death timing, placement and reward rows for every ending are undefined.
2. **Mission mana and HP persistence.** Where mission HP lives, start/end reset
   values, revive rounding and per-waypoint recovery ownership are undefined.
3. **Cargo inputs.** The ladder has no per-event deltas, no integrity budget, no
   clamped `applyCargo`, and no worktable for small X. Perfect may be
   unreachable or trivial.
4. **Team selection.** Pool (active vs roster), fainted eligibility, minimum,
   row/position override, abort and enforcement of `onMission` are undefined.
5. **MissionParty model.** Needs explicit fields (owner, source, level, mission
   HP/mana, downed, position) and a single authority for player availability.
6. **Fixed NPC definitions.** "Fixed level" does not define stats, job, skills or
   equipment; generated ids can collide.
7. **Reprisal.** No persisted registry, placement, precedence, expiry, battle
   settlement type, loss/flee consequences or never-visited policy.
8. **Trigger FIFO.** Sort key, tie-break, queue persistence and the rule for
   later pending missions at the same origin are undefined.
9. **Accepted mission cancel/abandon.** No terminal transition for a mission
   that is never triggered; can it be cancelled, is the commission refunded,
   does it block the origin queue?
10. **Running-state UI.** Running row content, top menu, locked navigation,
    save gating, mission map and marker are unspecified.
11. **Path battles and loot.** No character XP on completion, but path battle
    XP/loot and their screen are undefined; inventory-full behavior is silent.
12. **Guild Job XP.** 60 to every owned character conflicts with current
    active-team payout and with "no character XP"; define roster union, cap,
    job target and which outcomes pay it.
13. **Repeatable re-accept.** Completed runners are never removed, so the
    transport loop cannot be repeated; `Map.set` also breaks acceptance order.
14. **Observability.** A lost run leaves no trace; no mission journal, no
    breadcrumb, no debug view.

## 🟢 Nits

- Use one vocabulary: mission (board entity), journey (traversal), outcome
  (delivered/failed/fled/abandoned), grade (perfect/good/deficient/failed).
- Rename `quantity` to `maxQuantity`; define integer clamps.
- Restate the ladder as integer comparisons with one rounding rule; define
  “otherwise” as both thresholds ≥ 50.
- Use a typed union for sequence keys, not prefix parsing.
- Reuse `commission`; derive player slots; do not add parallel reward fields.
- Correct the stale hook list and name “Misiones” consistently.
- Keep the marker a pure function of route plan + cursor.

## Recommended next decision

The scope is signed as the full feature. The next decision must be the
pre-start lifecycle: does the mission become `running` at the trigger and keep
intro/team selection as run state, or does an aborted intro return it to
`accepted` with the trigger restored? Every other blocker depends on that
transition.
