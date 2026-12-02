// weather.js — the per-season weather pools and the weighted daily roll.
// One job: decide what the sky does today. Effects live in sim.js.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});

  // Pools are [name, weight] pairs per season; weights sum to 100.
  const POOLS = {
    Spring: [['Clear', 40], ['Rain', 40], ['Wind', 20]],
    Summer: [['Clear', 50], ['Heat', 30], ['Rain', 20]],
    Autumn: [['Wind', 40], ['Rain', 30], ['Clear', 30]],
    Winter: [['Frost', 40], ['Snow', 30], ['Clear', 30]],
  };

  const ICONS = { Clear: '☀', Rain: '🌧', Wind: '🌬', Heat: '🌡', Frost: '❄', Snow: '🌨' };

  // rng: a function returning [0,1). Weighted pick from the season's pool.
  function rollWeather(season, rng) {
    const pool = POOLS[season] || POOLS.Spring;
    let total = 0;
    for (const [, w] of pool) total += w;
    let pick = rng() * total;
    for (const [name, w] of pool) {
      pick -= w;
      if (pick < 0) return name;
    }
    return pool[pool.length - 1][0];
  }

  EG.weather = { POOLS, ICONS, rollWeather };
})();
