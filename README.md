# EMBERWICK GARDEN

![make.fun bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)
![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Revaaa28/makefun-gardening-game/rank.svg)
![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Revaaa28/makefun-gardening-game/reward.svg)

A season-long gardening game, entered in make.fun's
[Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200)
bounty.

One gardener, one year, four seasons. The year is 28 days — plant each of the
8 crops in its own season, keep the soil moist with a watering can that really
empties, clear the weeds and pests for compost, harvest into the basket and
sell it all at the market stall. Each season sets a goal — earn 400 coins
before it turns — tracked live under the top bar next to the year's totals,
and the gardener's almanac (the ALMANAC button) lists every crop's days,
price and season. The greenhouse takes any crop in any season
but grows it at a quarter pace out of season, and the weather is rolled fresh
every day: rain soaks the beds, frost bites tender crops, snow slows growth,
heat dries the soil and wind doubles the weeds.

**Score** = coins earned + 10 × harvests + 50 × crop kinds harvested. After
Winter Day 7 the year-end ledger is written and the year takes its place in
the best-years table.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # http://localhost:8080
```

- **WASD / arrows** move · **click a plot** to use the selected tool
- **1** Plant · **2** Water · **3** Harvest · **4** Compost · **Tab** cycle seed
- **Q** sell the harvest · **E** well / stall · **Space** nearest plot
- **P** pause · **M** mute · **Enter** start / restart

Static files only — no build step, no network requests. The source is split
one job per file under `game/js/` (state and rules in `sim.js`, the crop table
in `crops.js`, drawing in `render.js`, the staged screenshot scenes in
`staging.js`).

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
