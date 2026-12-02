// crops.js — the crop table, the seasons and the growth-stage ladder.
// One job: say what can be planted, when it is in season, and how a growth
// value reads as a stage. Nothing here touches state or the DOM.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});

  // days: seconds-of-game-days to mature is expressed as "days" and converted
  // by sim.js through DAY_LEN. seed: cost in coins. sell: coins per unit.
  // yield: units added to the basket per harvest. shape: how render.js draws it.
  const CROPS = {
    lettuce: { name: 'Lettuce', season: 'Spring', days: 3, seed: 4, sell: 9, yield: 2, hardy: false, shape: 'leaf', color: '#58b368' },
    pea: { name: 'Pea', season: 'Spring', days: 4, seed: 6, sell: 14, yield: 2, hardy: false, shape: 'vine', color: '#7bc96f' },
    tomato: { name: 'Tomato', season: 'Summer', days: 5, seed: 8, sell: 20, yield: 3, hardy: false, shape: 'bush', color: '#e2483d' },
    corn: { name: 'Corn', season: 'Summer', days: 6, seed: 10, sell: 26, yield: 3, hardy: false, shape: 'stalk', color: '#f2c531' },
    pumpkin: { name: 'Pumpkin', season: 'Autumn', days: 6, seed: 12, sell: 32, yield: 2, hardy: false, shape: 'mound', color: '#e07b26' },
    carrot: { name: 'Carrot', season: 'Autumn', days: 4, seed: 7, sell: 16, yield: 3, hardy: false, shape: 'root', color: '#ef8f2e' },
    kale: { name: 'Kale', season: 'Winter', days: 4, seed: 6, sell: 15, yield: 2, hardy: true, shape: 'leaf', color: '#3e7d4e' },
    turnip: { name: 'Turnip', season: 'Winter', days: 5, seed: 8, sell: 19, yield: 3, hardy: true, shape: 'root', color: '#cbb7d9' },
  };

  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const SEASON_CROPS = {
    Spring: ['lettuce', 'pea'],
    Summer: ['tomato', 'corn'],
    Autumn: ['pumpkin', 'carrot'],
    Winter: ['kale', 'turnip'],
  };

  // Growth 0..100 maps to five stages; 100 is Ready.
  const STAGES = ['Seed', 'Sprout', 'Growing', 'Near-ripe', 'Ready'];

  function stageOf(growth) {
    if (growth >= 100) return 4;
    if (growth >= 75) return 3;
    if (growth >= 50) return 2;
    if (growth >= 25) return 1;
    return 0;
  }

  // Day 1..28 -> season index 0..3 (7 days each).
  function seasonOfDay(day) {
    return SEASONS[Math.min(3, Math.floor((day - 1) / 7))];
  }

  function dayInSeason(day) {
    return ((day - 1) % 7) + 1;
  }

  function nextSeason(season) {
    const i = SEASONS.indexOf(season);
    return i >= 0 && i < 3 ? SEASONS[i + 1] : null;
  }

  EG.crops = { CROPS, SEASONS, SEASON_CROPS, STAGES, stageOf, seasonOfDay, dayInSeason, nextSeason };
})();
