// staging.js — the staged scenes (?scene=title|cover|planting|harvest|winter).
// One job: build a truthful mid-year moment through the game's own state —
// every figure below is live state the HUD computes from, never an overlay.
// Scenes freeze the sim so the frame is stable for its screenshot.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});
  const sim = EG.sim;
  const S = sim.state;

  function setPlot(id, kind, growth, moisture, flags) {
    const plot = S.plots[id];
    plot.crop = kind;
    plot.growth = growth;
    plot.moisture = moisture;
    plot.readyFired = growth >= 100;
    plot.fertilised = false;
    plot.weed = !!(flags && flags.weed);
    plot.pest = !!(flags && flags.pest);
  }

  function base(day, weather, x, y) {
    sim.resetYear();
    S.day = day;
    S.season = EG.crops.seasonOfDay(day);
    S.weather = weather;
    S.dayT = 10;
    S.gardener.x = x;
    S.gardener.y = y;
    S.phase = 'play';
    S.frozen = true;
  }

  // Summer Day 5 of a good year: all 26 plots working, six crops ripe, one
  // weed and one pest to deal with, the basket already holding a harvest.
  function sceneCover() {
    base(12, 'Clear', 560, 300);
    S.water = 60;
    S.tool = 'water';
    S.selectedSeed = 'tomato';
    S.seeds = { tomato: 6, corn: 4 };
    S.basket = { tomato: 12, corn: 9 };
    S.coins = 148;
    S.coinsEarned = 312;
    S.seasonEarned = 186;
    S.harvests = 41;
    S.compost = 3;
    S.kindsHarvested = new Set(['lettuce', 'pea', 'tomato', 'corn']);
    const rows = [
      ['tomato', 100, 55], ['tomato', 100, 48], ['tomato', 62, 70], ['tomato', 34, 82],
      ['corn', 100, 40], ['corn', 58, 66], ['corn', 28, 88], ['corn', 12, 75],
      ['tomato', 78, 60], ['tomato', 45, 52], ['corn', 88, 44], ['corn', 18, 90],
      ['corn', 100, 50], [null, 0, 60], ['corn', 52, 58], ['tomato', 55, 65],
      ['corn', 40, 75], ['tomato', 20, 85], ['corn', 90, 45], ['tomato', 100, 48],
      ['corn', 65, 55], ['tomato', 30, 80], ['corn', 100, 52], ['tomato', 15, 88],
      ['tomato', 66, 72], ['corn', 80, 64],
    ];
    rows.forEach((row, id) => setPlot(id, row[0], row[1], row[2]));
    S.plots[13].weed = true;
    S.plots[14].pest = true;
  }

  // Spring Day 2: the year just begun — a few young rows, a full can, an
  // empty basket and everything still to play for.
  function scenePlanting() {
    base(2, 'Clear', 420, 220);
    S.water = 100;
    S.tool = 'plant';
    S.selectedSeed = 'lettuce';
    S.seeds = { lettuce: 8, pea: 6 };
    S.basket = {};
    S.coins = 40;
    S.coinsEarned = 0;
    S.harvests = 0;
    S.compost = 1;
    setPlot(0, 'lettuce', 8, 80);
    setPlot(1, 'lettuce', 12, 78);
    setPlot(2, 'pea', 32, 70);
    setPlot(3, 'pea', 28, 74);
    setPlot(4, 'lettuce', 15, 78);
    setPlot(6, 'pea', 22, 72);
  }

  // Autumn Day 6: a wall of ripe pumpkins and carrots, the gardener standing
  // at the stall with a basket worth 496c.
  function sceneHarvest() {
    base(20, 'Clear', 1080, 500);
    S.water = 45;
    S.tool = 'harvest';
    S.selectedSeed = 'pumpkin';
    S.seeds = { pumpkin: 2, carrot: 3 };
    S.basket = { pumpkin: 8, carrot: 15 };
    S.coins = 312;
    S.coinsEarned = 640;
    S.seasonEarned = 300;
    S.harvests = 63;
    S.compost = 5;
    S.kindsHarvested = new Set(['lettuce', 'pea', 'tomato', 'corn', 'pumpkin', 'carrot']);
    const rows = [
      ['pumpkin', 100, 30], ['pumpkin', 100, 28], ['carrot', 100, 35], ['carrot', 100, 32],
      ['pumpkin', 100, 26], ['carrot', 100, 30], ['carrot', 82, 55], ['pumpkin', 64, 60],
      ['carrot', 100, 33], ['carrot', 100, 29], ['pumpkin', 100, 31], ['carrot', 76, 58],
      ['pumpkin', 100, 30], ['carrot', 100, 32], ['pumpkin', 88, 50], ['carrot', 100, 28],
      ['carrot', 100, 31], ['pumpkin', 100, 29], ['carrot', 92, 52], ['pumpkin', 70, 58],
      ['carrot', 100, 30], ['pumpkin', 100, 33], ['carrot', 84, 55], ['pumpkin', 100, 27],
      ['pumpkin', 100, 40],
    ];
    rows.forEach((row, id) => setPlot(id, row[0], row[1], row[2]));
  }

  // Winter Day 3, frost in the air: hardy kale and turnips in the beds, and
  // in the glasshouse a tomato grows out of season at a quarter pace.
  function sceneWinter() {
    base(24, 'Frost', 1060, 260);
    S.water = 80;
    S.tool = 'water';
    S.selectedSeed = 'kale';
    S.seeds = { kale: 5, turnip: 3 };
    S.basket = { kale: 6 };
    S.coins = 210;
    S.coinsEarned = 640;
    S.harvests = 71;
    S.compost = 2;
    S.kindsHarvested = new Set(['lettuce', 'pea', 'tomato', 'corn', 'pumpkin', 'carrot', 'kale']);
    const rows = {
      0: ['kale', 62, 45], 1: ['kale', 38, 50], 2: ['turnip', 55, 42], 3: ['turnip', 20, 48],
      4: ['kale', 100, 30], 5: ['turnip', 78, 36],
      12: ['kale', 45, 48], 13: ['turnip', 60, 44], 14: ['kale', 88, 40], 15: ['turnip', 30, 50],
      16: ['kale', 100, 32], 17: ['turnip', 72, 42], 18: ['kale', 25, 52], 19: ['turnip', 90, 38],
      20: ['kale', 55, 46], 21: ['turnip', 40, 50], 22: ['kale', 80, 36], 23: ['turnip', 15, 55],
      24: ['kale', 70, 65], 25: ['tomato', 50, 68],
    };
    for (const id of Object.keys(rows)) {
      const row = rows[id];
      setPlot(Number(id), row[0], row[1], row[2]);
    }
  }

  // The title frame: the cover's live mid-season garden under the title card
  // (main.js shows the card when scene=title). Same state, same figures — the
  // card prints what this state has actually earned, never a fresh year.
  function sceneTitle() {
    sceneCover();
  }

  const SCENES = { title: sceneTitle, cover: sceneCover, planting: scenePlanting, harvest: sceneHarvest, winter: sceneWinter };

  function applyScene(name) {
    const fn = SCENES[name];
    if (!fn) return false;
    fn();
    return true;
  }

  EG.staging = { applyScene, SCENES };
})();
