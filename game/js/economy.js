// economy.js — coins, basket value and the score formula.
// One job: turn a basket of produce into coins and keep the score honest.
// Score = coinsEarned + 10 x harvests + 50 x distinct crop kinds harvested.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});
  const { CROPS } = EG.crops;

  // Total sell value of a basket { kind: count }.
  function basketValue(basket) {
    let total = 0;
    for (const kind of Object.keys(basket)) {
      if (basket[kind] > 0 && CROPS[kind]) total += basket[kind] * CROPS[kind].sell;
    }
    return total;
  }

  function countKinds(basket) {
    let n = 0;
    for (const kind of Object.keys(basket)) if (basket[kind] > 0) n++;
    return n;
  }

  // The one score formula, used by the HUD, the scenes and the year-end ledger.
  function scoreOf(state) {
    return state.coinsEarned + 10 * state.harvests + 50 * state.kindsHarvested.size;
  }

  // The season goal: earn this many coins before the season turns. Progress
  // is the coins actually earned inside the current season (sim.js tracks it
  // in state.seasonEarned and resets it when the season flips).
  const SEASON_GOAL_TARGET = 400;

  function seasonGoal(state) {
    const earned = state.seasonEarned || 0;
    return {
      season: state.season,
      target: SEASON_GOAL_TARGET,
      earned,
      pct: Math.min(100, (earned / SEASON_GOAL_TARGET) * 100),
    };
  }

  EG.economy = { basketValue, countKinds, scoreOf, SEASON_GOAL_TARGET, seasonGoal };
})();
