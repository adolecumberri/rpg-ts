# Architecture

This repository has three areas with one dependency direction:

```
src/                 published library (@rpg)
worldTest/core/      game core and content (@core)
worldTest/web/       React/Vite app (imports @core and @rpg)
```

## Areas

- **`src/`** — the published `rpg-ts` library: `Character`, `Stats`, `Status*`,
  `Inventory`, `Item`, `EquipmentManager`, `Team`, `IntervalCombat` and the
  shared constants/types. It must not import from `worldTest/`.
- **`worldTest/core/`** — the game: world data, saves, missions, jobs, combat,
  damage, loot and the `WorldSession` orchestrator. It may import `src/` and
  other core modules; it must not import the web app.
- **`worldTest/web/`** — the browser app: React screens, the Vite entry and the
  UI-only assets. It may import both `@core` and `@rpg`; nothing imports it.

## Commands

```bash
npm run lint          # eslint over src, worldTest/core and worldTest/web/src
npm run typecheck     # tsc over worldTest/core and the web app
npm test              # jest suite
npm run build         # library build (lint + tsc project + rollup)
cd worldTest/web && npm run dev
```

## Boundaries

- `src/constants/` is leaf data only; classes may import constants, never the
  reverse.
- Shared game shapes live in leaf modules (`damage/contracts.ts`,
  `combat/fightTypes.ts`, `skillTree/types.ts`) so config/data modules do not
  import session or combat implementations.
- `worldTest/core/tsconfig.json` type-checks the core independently; a change
  that makes core depend on the web app fails that project.
