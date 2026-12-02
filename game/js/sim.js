// sim.js — the garden itself: state, layout, rules, actions, autopilot.
// One job: hold the truth of the year. Every number the HUD prints comes
// from the state built here; render.js only draws it, input.js only asks.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});
  const { CROPS, SEASON_CROPS, seasonOfDay } = EG.crops;
  const { rollWeather } = EG.weather;
  const { basketValue, scoreOf } = EG.economy;

  const DAY_LEN = 20;          // seconds per day
  const YEAR_DAYS = 28;        // 4 seasons x 7 days
  const CAN_MAX = 100;
  const WATER_COST = 12;       // can water spent per watering
  const WATER_ADD = 60;        // soil moisture gained per watering
  const MOISTURE_DECAY = 2.5;  // per second (x1.6 in Heat)
  const WEED_EVERY = 25;       // seconds between weed spawns
  const PEST_EVERY = 30;       // seconds between pest spawns
  const WALK_SPEED = 220;      // gardener px/s (player)
  const AUTO_SPEED = 200;      // gardener px/s (autopilot)

  // ---- layout (canvas 1280x800) -------------------------------------------
  // Beds: 3 columns x 2 rows of 190x170, each holding 2x2 plots of 86x76.
  function bedOrigin(bed) {
    return { x: 330 + (bed % 3) * 210, y: 150 + Math.floor(bed / 3) * 190 };
  }

  function plotRect(id) {
    if (id >= 24) {
      // Greenhouse plots: two tall plots inside the glasshouse.
      return { x: 990 + 12 + (id - 24) * 116, y: 150 + 14, w: 110, h: 140, greenhouse: true };
    }
    const bed = Math.floor(id / 4);
    const slot = id % 4;
    const o = bedOrigin(bed);
    return {
      x: o.x + 6 + (slot % 2) * 90,
      y: o.y + 6 + Math.floor(slot / 2) * 80,
      w: 86, h: 76, greenhouse: false,
    };
  }

  function plotCenter(id) {
    const r = plotRect(id);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  const WELL_RECT = { x: 60, y: 560, w: 120, h: 140 };
  const COMPOST_RECT = { x: 210, y: 580, w: 90, h: 100 };
  const STALL_RECT = { x: 1050, y: 560, w: 190, h: 140 };

  // ---- deterministic RNG (mulberry32, seed 7) ------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- state ---------------------------------------------------------------
  function emptyPlot(greenhouse) {
    return {
      crop: null, growth: 0, moisture: 60,
      weed: false, pest: false, fertilised: false, readyFired: false,
      greenhouse: !!greenhouse,
    };
  }

  function newPlots() {
    const plots = [];
    for (let i = 0; i < 24; i++) plots.push(emptyPlot(false));
    plots.push(emptyPlot(true), emptyPlot(true));
    return plots;
  }

  const state = {
    phase: 'title', // 'title' | 'play' | 'over'
    paused: false,
    frozen: false,
    day: 1, dayT: 0, season: 'Spring', weather: 'Clear',
    coins: 40, coinsEarned: 0, seasonEarned: 0, water: CAN_MAX, compost: 0,
    seeds: { lettuce: 6, pea: 4 },
    basket: {},
    harvests: 0, harvestsToday: 0, bestDay: 0,
    kindsHarvested: new Set(),
    weedsCleared: 0, pestsCleared: 0,
    tool: 'water', selectedSeed: 'lettuce',
    gardener: { x: 640, y: 430, face: 1, walk: 0 },
    keys: {},
    plots: newPlots(),
    weedT: WEED_EVERY, pestT: PEST_EVERY,
    toastMsg: '', toastT: 0,
    ledger: null, lastRank: -1,
    autoT: 0, autoTarget: null,
    rng: mulberry32(7),
  };

  function toast(msg, seconds) {
    state.toastMsg = msg;
    state.toastT = seconds || 2.4;
  }

  // A fresh year: the §3 starting state.
  function resetYear() {
    state.day = 1; state.dayT = 0;
    state.season = 'Spring'; state.weather = 'Clear';
    state.coins = 40; state.coinsEarned = 0; state.seasonEarned = 0;
    state.water = CAN_MAX; state.compost = 0;
    state.seeds = { lettuce: 6, pea: 4 };
    state.basket = {};
    state.harvests = 0; state.harvestsToday = 0; state.bestDay = 0;
    state.kindsHarvested = new Set();
    state.weedsCleared = 0; state.pestsCleared = 0;
    state.tool = 'water'; state.selectedSeed = 'lettuce';
    state.gardener.x = 640; state.gardener.y = 430; state.gardener.face = 1;
    state.plots = newPlots();
    state.weedT = WEED_EVERY; state.pestT = PEST_EVERY;
    state.toastMsg = ''; state.toastT = 0;
    state.ledger = null; state.lastRank = -1;
    state.autoT = 0; state.autoTarget = null;
    state.paused = false; state.frozen = false;
    state.rng = mulberry32(7);
    EG.feel.clearAll();
  }

  // The title screen's demo garden, tended live by the autopilot.
  function setupDemoGarden() {
    resetYear();
    const demo = {
      0: ['lettuce', 45], 1: ['lettuce', 80], 2: ['pea', 60], 3: ['pea', 100],
      4: ['lettuce', 20], 5: ['pea', 35], 8: ['lettuce', 100], 9: ['pea', 55],
      12: ['pea', 70], 14: ['lettuce', 30], 16: ['pea', 90], 18: ['lettuce', 55],
      20: ['pea', 40], 22: ['lettuce', 75], 24: ['lettuce', 60], 25: ['pea', 45],
    };
    for (const id of Object.keys(demo)) {
      const plot = state.plots[Number(id)];
      plot.crop = demo[id][0];
      plot.growth = demo[id][1];
      plot.readyFired = plot.growth >= 100;
    }
    state.phase = 'title';
  }

  function score() {
    return scoreOf(state);
  }

  // ---- growth ---------------------------------------------------------------
  function moistureFactor(moisture) {
    if (moisture >= 30) return 1;
    if (moisture >= 10) return 0.5;
    return 0;
  }

  function growthRatePerSecond(plot) {
    const crop = CROPS[plot.crop];
    let rate = (100 / crop.days) / DAY_LEN;
    rate *= moistureFactor(plot.moisture);
    if (plot.pest) rate *= 0;
    if (plot.fertilised) rate *= 1.5;
    if (state.weather === 'Snow') rate *= 0.5;
    // Out-of-season growth is only reachable in the greenhouse: beds can only
    // be planted in season, the glasshouse accepts anything and pays for it.
    if (plot.greenhouse && crop.season !== state.season) rate *= 0.25;
    return rate;
  }

  // ---- the day ---------------------------------------------------------------
  function applyWeather() {
    if (state.weather === 'Rain') {
      for (const plot of state.plots) plot.moisture = Math.min(100, plot.moisture + 30);
      state.water = Math.min(CAN_MAX, state.water + 20);
      toast('Rain — every bed soaked, the can topped up.');
    } else if (state.weather === 'Frost') {
      let bitten = 0;
      for (const plot of state.plots) {
        if (plot.crop && !plot.greenhouse && !CROPS[plot.crop].hardy && plot.growth > 0) {
          plot.growth = Math.max(0, plot.growth - 15);
          plot.readyFired = plot.growth >= 100;
          bitten++;
        }
      }
      if (bitten > 0) toast(`Frost bit ${bitten} crop${bitten === 1 ? '' : 's'} — hardy and greenhouse crops are safe.`);
    }
  }

  function advanceDay() {
    state.day += 1;
    state.bestDay = Math.max(state.bestDay, state.harvestsToday);
    state.harvestsToday = 0;
    if (state.day > YEAR_DAYS) {
      yearEnd();
      return;
    }
    const seasonBefore = state.season;
    state.season = seasonOfDay(state.day);
    state.weather = rollWeather(state.season, state.rng);
    applyWeather();
    if (state.season !== seasonBefore) {
      state.seasonEarned = 0;
      toast(`${state.season} begins — new seeds in the pouch!`);
      EG.audio.play('season');
      // Keep the selected seed plantable: follow the season if it went stale.
      if (CROPS[state.selectedSeed].season !== state.season && !SEASON_CROPS[state.season].includes(state.selectedSeed)) {
        state.selectedSeed = SEASON_CROPS[state.season][0];
      }
    }
  }

  function yearEnd() {
    state.phase = 'over';
    state.bestDay = Math.max(state.bestDay, state.harvestsToday);
    const finalScore = score();
    state.ledger = {
      score: finalScore,
      harvests: state.harvests,
      coinsEarned: state.coinsEarned,
      diversity: `${state.kindsHarvested.size} / 8`,
      bestDay: state.bestDay,
      weedsCleared: state.weedsCleared,
      pestsCleared: state.pestsCleared,
      days: YEAR_DAYS,
    };
    state.lastRank = EG.save.recordYear({
      score: finalScore,
      harvests: state.harvests,
      coinsEarned: state.coinsEarned,
      diversity: state.ledger.diversity,
      bestDay: state.bestDay,
      weedsCleared: state.weedsCleared,
      pestsCleared: state.pestsCleared,
      days: YEAR_DAYS,
    });
  }

  // ---- actions ---------------------------------------------------------------
  function clearWeedOrPest(plot) {
    const c = plotCenter(state.plots.indexOf(plot));
    if (plot.weed) {
      plot.weed = false;
      state.weedsCleared += 1;
      state.compost += 1;
      toast('Weed cleared — +1 compost.');
    } else {
      plot.pest = false;
      state.pestsCleared += 1;
      state.compost += 1;
      toast('Pest cleared — +1 compost, growth resumes.');
    }
    EG.feel.burst(c.x, c.y, '#8a6d3b', 8, 50, 20);
    EG.audio.play('clear');
    return true;
  }

  function plantAt(plot) {
    const kind = state.selectedSeed;
    const crop = CROPS[kind];
    if (plot.crop) { toast('That plot is already planted.'); EG.audio.play('error'); return false; }
    if ((state.seeds[kind] || 0) <= 0) { toast(`No ${crop.name} seeds left — buy more below.`); EG.audio.play('error'); return false; }
    if (crop.season !== state.season && !plot.greenhouse) {
      toast('Out of season — try the greenhouse.');
      EG.audio.play('error');
      return false;
    }
    state.seeds[kind] -= 1;
    plot.crop = kind;
    plot.growth = 0;
    plot.fertilised = false;
    plot.readyFired = false;
    const c = plotCenter(state.plots.indexOf(plot));
    EG.feel.burst(c.x, c.y, '#58b368', 10, 55, 35);
    EG.audio.play('plant');
    return true;
  }

  function waterAt(plot) {
    if (state.water < WATER_COST) {
      toast('The can is empty — refill at the well.');
      EG.audio.play('error');
      return false;
    }
    state.water -= WATER_COST;
    plot.moisture = Math.min(100, plot.moisture + WATER_ADD);
    const c = plotCenter(state.plots.indexOf(plot));
    EG.feel.droplets(c.x, c.y, 12);
    EG.audio.play('water');
    return true;
  }

  function harvestAt(plot) {
    if (!plot.crop || plot.growth < 100) {
      toast('Nothing ripe here yet.');
      EG.audio.play('error');
      return false;
    }
    const kind = plot.crop;
    const crop = CROPS[kind];
    state.basket[kind] = (state.basket[kind] || 0) + crop.yield;
    state.harvests += 1;
    state.harvestsToday += 1;
    state.kindsHarvested.add(kind);
    plot.crop = null;
    plot.growth = 0;
    plot.fertilised = false;
    plot.pest = false;
    plot.readyFired = false;
    const c = plotCenter(state.plots.indexOf(plot));
    EG.feel.burst(c.x, c.y, '#f2c531', 12, 60, 40);
    EG.feel.floatText(c.x, c.y - 14, `+${crop.yield} ${crop.name}`, '#ffe9a3');
    EG.audio.play('harvest');
    return true;
  }

  function compostAt(plot) {
    if (!plot.crop || plot.growth >= 100) { toast('Compost goes on a growing crop.'); EG.audio.play('error'); return false; }
    if (plot.fertilised) { toast('Already composted — it grows half as fast again.'); return false; }
    if (state.compost <= 0) { toast('No compost ready — clear a weed or a pest.'); EG.audio.play('error'); return false; }
    state.compost -= 1;
    plot.fertilised = true;
    const c = plotCenter(state.plots.indexOf(plot));
    EG.feel.burst(c.x, c.y, '#7a5c38', 10, 50, 25);
    EG.audio.play('plant');
    return true;
  }

  // The one entry point for "use the selected tool on plot id".
  function usePlot(id) {
    const plot = state.plots[id];
    if (!plot) return false;
    if (plot.weed || plot.pest) return clearWeedOrPest(plot);
    if (state.tool === 'plant') return plantAt(plot);
    if (state.tool === 'water') return waterAt(plot);
    if (state.tool === 'harvest') return harvestAt(plot);
    if (state.tool === 'compost') return compostAt(plot);
    return false;
  }

  function refill() {
    if (state.water >= CAN_MAX) { toast('The can is already full.'); return false; }
    state.water = CAN_MAX;
    toast('Can refilled at the well.');
    EG.audio.play('water');
    return true;
  }

  function sell() {
    const value = basketValue(state.basket);
    if (value <= 0) { toast('The basket is empty — harvest something first.'); EG.audio.play('error'); return false; }
    state.coins += value;
    state.coinsEarned += value;
    state.seasonEarned += value;
    state.basket = {};
    EG.feel.floatText(STALL_RECT.x + STALL_RECT.w / 2, STALL_RECT.y - 8, `+${value}c`, '#ffe9a3');
    toast(`Sold the harvest for ${value}c.`);
    EG.audio.play('coin');
    return true;
  }

  function buySeed(kind) {
    const crop = CROPS[kind];
    if (!crop) return false;
    if (state.coins < crop.seed) { toast(`Not enough coins for a ${crop.name} seed (${crop.seed}c).`); EG.audio.play('error'); return false; }
    state.coins -= crop.seed;
    state.seeds[kind] = (state.seeds[kind] || 0) + 1;
    EG.audio.play('coin');
    return true;
  }

  // E key / stall-and-well clicks: whichever the gardener stands near.
  function interact() {
    const g = state.gardener;
    const wellC = { x: WELL_RECT.x + WELL_RECT.w / 2, y: WELL_RECT.y + WELL_RECT.h / 2 };
    const stallC = { x: STALL_RECT.x + STALL_RECT.w / 2, y: STALL_RECT.y + STALL_RECT.h / 2 };
    const dWell = Math.hypot(g.x - wellC.x, g.y - wellC.y);
    const dStall = Math.hypot(g.x - stallC.x, g.y - stallC.y);
    if (dWell <= dStall && dWell < 170) return refill();
    if (dStall < 190) return sell();
    toast('Nothing to use here — stand by the well or the stall.');
    return false;
  }

  function setTool(tool) {
    state.tool = tool;
    EG.audio.play('click');
  }

  function cycleSeed() {
    const kinds = Object.keys(CROPS);
    let i = kinds.indexOf(state.selectedSeed);
    for (let step = 0; step < kinds.length; step++) {
      i = (i + 1) % kinds.length;
      if ((state.seeds[kinds[i]] || 0) > 0) { state.selectedSeed = kinds[i]; return; }
    }
  }

  // ---- spawns ------------------------------------------------------------------
  function spawnWeed() {
    const empty = state.plots.filter((p) => !p.crop && !p.weed);
    if (empty.length === 0) return;
    const plot = empty[Math.floor(state.rng() * empty.length)];
    plot.weed = true;
  }

  function spawnPest() {
    const growing = state.plots.filter((p) => p.crop && p.growth < 100 && !p.pest);
    if (growing.length === 0) return;
    const plot = growing[Math.floor(state.rng() * growing.length)];
    plot.pest = true;
  }

  // ---- movement + autopilot ------------------------------------------------------
  function moveGardener(dt, dx, dy, speed) {
    const g = state.gardener;
    if (dx !== 0) g.face = dx > 0 ? 1 : -1;
    g.x = Math.max(20, Math.min(1260, g.x + dx * speed * dt));
    g.y = Math.max(100, Math.min(780, g.y + dy * speed * dt));
    if (dx !== 0 || dy !== 0) g.walk += dt * 9;
  }

  function nearestPlotWhere(pred) {
    const g = state.gardener;
    let best = null;
    let bestD = Infinity;
    state.plots.forEach((plot, id) => {
      if (!pred(plot)) return;
      const c = plotCenter(id);
      const d = Math.hypot(g.x - c.x, g.y - c.y);
      if (d < bestD) { bestD = d; best = id; }
    });
    return best;
  }

  // The title-screen gardener plays the real game with the real functions.
  function autopilotTick(dt) {
    const g = state.gardener;
    state.autoT -= dt;
    if (state.autoT <= 0 || !state.autoTarget) {
      state.autoT = 0.9;
      state.autoTarget = null;
      const ready = nearestPlotWhere((p) => p.crop && p.growth >= 100);
      if (ready !== null) state.autoTarget = { kind: 'plot', id: ready, tool: 'harvest' };
      if (!state.autoTarget) {
        let driest = null;
        let driestM = Infinity;
        state.plots.forEach((plot, id) => {
          if (plot.crop && plot.growth < 100 && plot.moisture < driestM) { driestM = plot.moisture; driest = id; }
        });
        if (driest !== null && state.water >= WATER_COST) state.autoTarget = { kind: 'plot', id: driest, tool: 'water' };
      }
      if (!state.autoTarget && state.water < WATER_COST) state.autoTarget = { kind: 'well' };
      if (!state.autoTarget) {
        const empty = nearestPlotWhere((p) => !p.crop && !p.weed);
        const seedKind = SEASON_CROPS[state.season].find((k) => (state.seeds[k] || 0) > 0);
        if (empty !== null && seedKind) state.autoTarget = { kind: 'plot', id: empty, tool: 'plant', seed: seedKind };
      }
    }
    const t = state.autoTarget;
    if (!t) return;
    const dest = t.kind === 'well'
      ? { x: WELL_RECT.x + WELL_RECT.w / 2, y: WELL_RECT.y + WELL_RECT.h + 24 }
      : plotCenter(t.id);
    const dx = dest.x - g.x;
    const dy = dest.y - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 55) {
      if (t.kind === 'well') refill();
      else {
        const prevTool = state.tool;
        const prevSeed = state.selectedSeed;
        state.tool = t.tool;
        if (t.seed) state.selectedSeed = t.seed;
        usePlot(t.id);
        state.tool = prevTool;
        state.selectedSeed = prevSeed;
      }
      state.autoTarget = null;
      state.autoT = 0.4;
      return;
    }
    moveGardener(dt, dx / dist, dy / dist, AUTO_SPEED);
  }

  // ---- the frame update ---------------------------------------------------------
  function update(dt) {
    EG.feel.update(dt);
    if (state.toastT > 0) state.toastT -= dt;
    if (state.phase === 'title') { autopilotTick(dt); tickWorld(dt, false); return; }
    if (state.phase !== 'play' || state.paused || state.frozen) return;

    const k = state.keys;
    let dx = 0;
    let dy = 0;
    if (k.left) dx -= 1;
    if (k.right) dx += 1;
    if (k.up) dy -= 1;
    if (k.down) dy += 1;
    if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    moveGardener(dt, dx, dy, WALK_SPEED);

    tickWorld(dt, true);
  }

  // Shared world ticking: day clock, growth, moisture, spawns. On the title
  // screen the day clock does not run (advanceDays=false) but crops still grow.
  function tickWorld(dt, advanceDays) {
    if (advanceDays) {
      state.dayT += dt;
      while (state.dayT >= DAY_LEN && state.phase === 'play') {
        state.dayT -= DAY_LEN;
        advanceDay();
      }
      if (state.phase !== 'play') return;
    }

    const decay = MOISTURE_DECAY * (state.weather === 'Heat' ? 1.6 : 1);
    for (const plot of state.plots) {
      plot.moisture = Math.max(0, plot.moisture - decay * dt);
      if (plot.crop && plot.growth < 100) {
        plot.growth = Math.min(100, plot.growth + growthRatePerSecond(plot) * dt);
        if (plot.growth >= 100 && !plot.readyFired) {
          plot.readyFired = true;
          toast(`${CROPS[plot.crop].name} is ready to harvest!`);
          EG.audio.play('ready');
        }
      }
    }

    state.weedT -= dt;
    if (state.weedT <= 0) {
      state.weedT = state.weather === 'Wind' ? WEED_EVERY / 2 : WEED_EVERY;
      spawnWeed();
    }
    state.pestT -= dt;
    if (state.pestT <= 0) {
      state.pestT = PEST_EVERY;
      spawnPest();
    }
  }

  EG.sim = {
    state, DAY_LEN, YEAR_DAYS, CAN_MAX, WATER_COST, WATER_ADD,
    bedOrigin, plotRect, plotCenter, WELL_RECT, COMPOST_RECT, STALL_RECT,
    mulberry32, resetYear, setupDemoGarden, score, toast,
    advanceDay, applyWeather, yearEnd, growthRatePerSecond, moistureFactor,
    usePlot, refill, sell, buySeed, interact, setTool, cycleSeed, update,
  };
})();
