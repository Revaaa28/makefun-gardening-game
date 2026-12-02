// save.js — localStorage persistence: the best-years table and the mute flag.
// One job: remember what survives a reload. Nothing else is stored.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});

  const YEARS_KEY = 'emberwick-garden-best-years-v1';
  const MUTE_KEY = 'emberwick-garden-muted-v1';
  const MAX_YEARS = 5;

  function loadBestYears() {
    try {
      const raw = localStorage.getItem(YEARS_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list.slice(0, MAX_YEARS) : [];
    } catch (err) {
      return [];
    }
  }

  // Insert a finished year's ledger; returns its rank (0 = new best) or -1.
  function recordYear(entry) {
    const list = loadBestYears();
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, MAX_YEARS);
    const rank = trimmed.indexOf(entry);
    try {
      localStorage.setItem(YEARS_KEY, JSON.stringify(trimmed));
    } catch (err) {
      /* storage full or blocked: the year still shows on the end screen */
    }
    return rank;
  }

  function loadMuted() {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function saveMuted(muted) {
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch (err) {
      /* ignore */
    }
  }

  EG.save = { loadBestYears, recordYear, loadMuted, saveMuted, MAX_YEARS };
})();
