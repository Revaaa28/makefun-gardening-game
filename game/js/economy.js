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

  EG.economy = { basketValue, countKinds, scoreOf };
})();
