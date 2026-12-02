// main.js — boot, screens, the frame loop and the DOM HUD.
// One job: wire the modules together and keep every number on the page a
// live reading of sim state. The rules live in sim.js; this only presents.
(function () {
  'use strict';

  const EG = window.EG;
  const sim = EG.sim;
  const S = sim.state;
  const { CROPS, SEASON_CROPS, SEASONS, seasonOfDay, dayInSeason, nextSeason } = EG.crops;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');

  let overShown = false;

  // ---- HUD ------------------------------------------------------------------
  function pouchOrder() {
    const seasonKinds = SEASON_CROPS[S.season];
    const rest = Object.keys(CROPS).filter((k) => !seasonKinds.includes(k) && (S.seeds[k] || 0) > 0);
    return [...seasonKinds, ...rest];
  }

  let lastHudKey = '';

  function refreshHud() {
    // Cheap text reads update every call; the rebuilt lists (calendar, pouch,
    // basket, seed chips) only rebuild when a signature of their inputs moves,
    // so a click is never lost to a mid-press DOM swap.
    const hudKey = [
      S.day, S.season, S.coins, S.water, S.compost, S.tool, S.selectedSeed,
      JSON.stringify(S.seeds), JSON.stringify(S.basket),
    ].join('|');
    const listsChanged = hudKey !== lastHudKey;
    lastHudKey = hudKey;

    $('seasonName').textContent = S.season.toUpperCase();
    $('dayLine').textContent = `Day ${dayInSeason(S.day)} / 7 · Year day ${S.day} / 28`;
    $('weatherLine').textContent = `${EG.weather.ICONS[S.weather] || ''} ${S.weather}`;
    $('coins').textContent = `🪙 ${S.coins}`;
    $('score').textContent = `SCORE ${sim.score()}`;
    $('soundBtn').textContent = EG.audio.isMuted() ? 'SOUND: OFF (M)' : 'SOUND: ON (M)';

    const next = nextSeason(S.season);
    $('calLabel').textContent = `Season ${SEASONS.indexOf(S.season) + 1} of 4 · next: ${next || '—'}`;
    if (listsChanged) {
      const cal = $('calendar');
      cal.innerHTML = '';
      const today = dayInSeason(S.day);
      for (let d = 1; d <= 7; d++) {
        const cell = document.createElement('div');
        cell.className = 'cal-cell' + (d === today ? ' today' : d < today ? ' past' : '');
        cell.textContent = String(d);
        cal.appendChild(cell);
      }

      const pouch = $('seedPouch');
      pouch.innerHTML = '';
      for (const kind of pouchOrder()) {
        const row = document.createElement('div');
        row.className = 'hud-row';
        row.textContent = `${CROPS[kind].name} ×${S.seeds[kind] || 0} · ${CROPS[kind].seed}c`;
        pouch.appendChild(row);
      }

      const basket = $('basketList');
      basket.innerHTML = '';
      const kinds = Object.keys(S.basket).filter((k) => S.basket[k] > 0);
      if (kinds.length === 0) {
        const row = document.createElement('div');
        row.className = 'hud-row dim';
        row.textContent = 'Basket empty — harvest something!';
        basket.appendChild(row);
      } else {
        for (const kind of kinds) {
          const row = document.createElement('div');
          row.className = 'hud-row';
          row.textContent = `${CROPS[kind].name} ×${S.basket[kind]} · ${CROPS[kind].sell}c ea`;
          basket.appendChild(row);
        }
      }
    }
    $('compostLine').textContent = `${S.compost} ready`;

    // The season-goal strip and the carried-over totals: plain text reads of
    // the same state, refreshed every call like the coins and score above.
    const goal = EG.economy.seasonGoal(S);
    $('goalLabel').textContent = `SEASON GOAL — EARN ${goal.target}c THIS ${goal.season.toUpperCase()}`;
    $('goalFill').style.width = `${goal.pct}%`;
    $('goalNums').textContent = `${goal.earned} / ${goal.target}c`;
    $('totEarned').textContent = `EARNED ${S.coinsEarned}c`;
    $('totHarvests').textContent = `HARVESTS ${S.harvests}`;
    $('totScore').textContent = `SCORE ${sim.score()}`;

    $('waterFill').style.width = `${S.water}%`;
    $('waterFill').classList.toggle('low', S.water < 24);
    $('waterText').textContent = `${Math.round(S.water)} / 100`;

    const toolNames = { plant: 'Plant', water: 'Water', harvest: 'Harvest', compost: 'Compost' };
    $('toolName').textContent = toolNames[S.tool];
    document.querySelectorAll('.tool-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === S.tool);
    });

    const chips = $('seedChips');
    if (listsChanged) {
      chips.innerHTML = '';
      for (const kind of SEASON_CROPS[S.season]) {
      const chip = document.createElement('button');
      chip.className = 'seed-chip' + (S.selectedSeed === kind ? ' selected' : '');
      chip.textContent = `${CROPS[kind].name} ×${S.seeds[kind] || 0}`;
        chip.addEventListener('click', () => { S.selectedSeed = kind; EG.audio.play('click'); refreshHud(); });
        chips.appendChild(chip);
      }
    }

    const buy = $('buyBtn');
    buy.textContent = `BUY 1 · ${CROPS[S.selectedSeed].seed}c`;
    buy.disabled = S.coins < CROPS[S.selectedSeed].seed;

    const value = EG.economy.basketValue(S.basket);
    const sell = $('sellBtn');
    sell.textContent = `SELL HARVEST · ${value}c (Q)`;
    sell.disabled = value <= 0;
  }

  function syncToast() {
    const toast = $('toast');
    if (S.toastT > 0 && S.toastMsg) {
      toast.textContent = S.toastMsg;
      toast.classList.add('show');
    } else {
      toast.classList.remove('show');
    }
  }

  // ---- screens ----------------------------------------------------------------
  function yearsTable(el, highlightRank) {
    const years = EG.save.loadBestYears();
    el.innerHTML = '';
    if (years.length === 0) {
      const p = document.createElement('div');
      p.className = 'years-empty';
      p.textContent = 'No years yet — be the first.';
      el.appendChild(p);
      return;
    }
    years.forEach((y, i) => {
      const row = document.createElement('div');
      row.className = 'years-row' + (i === highlightRank ? ' new' : '');
      row.textContent = `#${i + 1}  Score ${y.score} · ${y.harvests} harvests · ${y.coinsEarned}c earned · ${y.diversity} crops`;
      el.appendChild(row);
    });
  }

  function showOnly(panelId) {
    for (const id of ['titlePanel', 'stageTitlePanel', 'howPanel', 'overPanel', 'pausePanel']) {
      $(id).classList.toggle('hidden', id !== panelId);
    }
  }

  // The almanac: one row per crop, every figure read from the crop table in
  // crops.js — the title card and the in-game panel both render from here, so
  // the numbers can never drift apart. A crop in the current season is lit.
  function buildAlmanac(el) {
    el.innerHTML = '';
    for (const kind of Object.keys(CROPS)) {
      const crop = CROPS[kind];
      const row = document.createElement('div');
      row.className = 'almanac-row' + (crop.season === S.season ? ' in-season' : '');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = crop.color;
      const name = document.createElement('span');
      name.className = 'cname';
      name.textContent = crop.name;
      const data = document.createElement('span');
      data.className = 'cdata';
      data.textContent = `${crop.days} days · sells ${crop.sell}c · ${crop.season}`;
      row.appendChild(dot);
      row.appendChild(name);
      row.appendChild(data);
      if (crop.season === S.season) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = 'IN SEASON';
        row.appendChild(tag);
      }
      el.appendChild(row);
    }
  }

  // The staged title frame (scene=title): the card prints the live cover
  // state's own totals and season-goal progress — nothing on it is a fresh
  // year's zero.
  function buildStageTitle() {
    $('stageTotals').textContent =
      `${S.season} Day ${dayInSeason(S.day)} of 7 · ${S.coinsEarned}c earned this year · ${S.harvests} harvests · SCORE ${sim.score()}`;
    const goal = EG.economy.seasonGoal(S);
    $('stageGoalLabel').textContent = `SEASON GOAL — EARN ${goal.target}c THIS ${goal.season.toUpperCase()}`;
    $('stageGoalFill').style.width = `${goal.pct}%`;
    $('stageGoalNums').textContent = `${goal.earned} / ${goal.target}c`;
    buildAlmanac($('stageAlmanac'));
  }

  function startGame() {
    sim.resetYear();
    S.phase = 'play';
    overShown = false;
    showOnly(null);
    refreshHud();
  }

  function toTitle() {
    sim.setupDemoGarden();
    S.paused = false;
    overShown = false;
    yearsTable($('titleYears'), -1);
    showOnly('titlePanel');
    refreshHud();
  }

  function showYearEnd() {
    const L = S.ledger;
    if (!L) return;
    const grid = $('ledgerGrid');
    grid.innerHTML = '';
    const rows = [
      ['Final score', L.score],
      ['Harvests', L.harvests],
      ['Coins earned', `${L.coinsEarned}c`],
      ['Crop variety', L.diversity],
      ['Best day', `${L.bestDay} harvests`],
      ['Weeds cleared', L.weedsCleared],
      ['Pests cleared', L.pestsCleared],
      ['Days tended', L.days],
    ];
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      row.className = 'ledger-row';
      const a = document.createElement('span');
      a.textContent = label;
      const b = document.createElement('span');
      b.textContent = String(value);
      row.appendChild(a);
      row.appendChild(b);
      grid.appendChild(row);
    }
    yearsTable($('overYears'), S.lastRank);
    showOnly('overPanel');
  }

  function togglePause() {
    if (S.phase !== 'play' || S.frozen) return;
    S.paused = !S.paused;
    if (S.paused) showOnly('pausePanel');
    else showOnly(null);
  }

  function toggleMute() {
    EG.audio.toggleMute();
    refreshHud();
  }

  function onEnter() {
    if (!$('howPanel').classList.contains('hidden')) { showOnly(S.phase === 'title' ? 'titlePanel' : null); return; }
    if (S.phase === 'title' || S.phase === 'over') startGame();
  }

  // ---- wiring -------------------------------------------------------------------
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.addEventListener('click', () => { sim.setTool(btn.dataset.tool); refreshHud(); });
  });
  $('buyBtn').addEventListener('click', () => { sim.buySeed(S.selectedSeed); refreshHud(); });
  $('sellBtn').addEventListener('click', () => { sim.sell(); refreshHud(); });
  $('soundBtn').addEventListener('click', () => toggleMute());
  $('startBtn').addEventListener('click', () => { EG.audio.unlock(); startGame(); });
  $('stageStartBtn').addEventListener('click', () => { EG.audio.unlock(); startGame(); });
  $('almanacBtn').addEventListener('click', () => {
    buildAlmanac($('almanacTable'));
    $('almanacPanel').classList.remove('hidden');
    EG.audio.play('click');
  });
  $('almanacCloseBtn').addEventListener('click', () => {
    $('almanacPanel').classList.add('hidden');
    EG.audio.play('click');
  });
  $('howBtn').addEventListener('click', () => showOnly('howPanel'));
  $('howBackBtn').addEventListener('click', () => showOnly('titlePanel'));
  $('againBtn').addEventListener('click', () => startGame());
  $('titleBtn').addEventListener('click', () => toTitle());
  $('resumeBtn').addEventListener('click', () => togglePause());
  $('quitBtn').addEventListener('click', () => toTitle());

  EG.input.attach(canvas, { refreshHud, togglePause, toggleMute, onEnter });

  // ---- boot ---------------------------------------------------------------------
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  if (scene && EG.staging.applyScene(scene)) {
    if (scene === 'title') {
      buildStageTitle();
      showOnly('stageTitlePanel');
    } else {
      showOnly(null);
    }
  } else {
    sim.setupDemoGarden();
    yearsTable($('titleYears'), -1);
    showOnly('titlePanel');
  }
  refreshHud();

  // ---- the loop -------------------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    sim.update(dt);
    EG.render.draw(ctx, S);
    syncToast();
    if (S.phase === 'over' && !overShown) {
      overShown = true;
      showYearEnd();
    }
    // The HUD follows live state; a light refresh each frame keeps the
    // calendar, gauges and buttons honest without any event bookkeeping.
    refreshHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Test hooks: the smoke test drives the real game through these.
  window.__EG = {
    state: S,
    startGame,
    toTitle,
    applyScene: (name) => {
      const ok = EG.staging.applyScene(name);
      if (ok) {
        if (name === 'title') { buildStageTitle(); showOnly('stageTitlePanel'); }
        else showOnly(null);
        refreshHud();
      }
      return ok;
    },
    usePlot: (id) => { const ok = sim.usePlot(id); refreshHud(); return ok; },
    sell: () => { const ok = sim.sell(); refreshHud(); return ok; },
    setTool: (tool) => { sim.setTool(tool); refreshHud(); },
    refreshHud,
  };
})();
