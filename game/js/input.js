// input.js — keyboard and mouse. One job: turn the player's hands into
// calls on sim and main. It holds no rules of its own.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});
  const sim = EG.sim;
  const S = sim.state;

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };

  function canvasPos(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function plotAt(x, y) {
    for (let id = 0; id < 26; id++) {
      const r = sim.plotRect(id);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
    }
    return -1;
  }

  function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function nearestPlotWithin(range) {
    const g = S.gardener;
    let best = -1;
    let bestD = range;
    for (let id = 0; id < 26; id++) {
      const c = sim.plotCenter(id);
      const d = Math.hypot(g.x - c.x, g.y - c.y);
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  }

  function attach(canvas, hooks) {
    window.addEventListener('keydown', (event) => {
      EG.audio.unlock();
      const dir = KEYMAP[event.code];
      if (dir) {
        S.keys[dir] = true;
        if (S.phase === 'play') event.preventDefault();
        return;
      }
      if (event.repeat) return;
      if (event.code === 'Enter') { hooks.onEnter(); return; }
      if (S.phase !== 'play') return;
      switch (event.code) {
        case 'Digit1': sim.setTool('plant'); hooks.refreshHud(); break;
        case 'Digit2': sim.setTool('water'); hooks.refreshHud(); break;
        case 'Digit3': sim.setTool('harvest'); hooks.refreshHud(); break;
        case 'Digit4': sim.setTool('compost'); hooks.refreshHud(); break;
        case 'Tab': event.preventDefault(); sim.cycleSeed(); hooks.refreshHud(); break;
        case 'KeyQ': sim.sell(); hooks.refreshHud(); break;
        case 'KeyE': sim.interact(); hooks.refreshHud(); break;
        case 'Space': {
          event.preventDefault();
          const id = nearestPlotWithin(100);
          if (id >= 0) sim.usePlot(id);
          hooks.refreshHud();
          break;
        }
        case 'KeyP':
        case 'Escape': hooks.togglePause(); break;
        case 'KeyM': hooks.toggleMute(); break;
        default: break;
      }
    });

    window.addEventListener('keyup', (event) => {
      const dir = KEYMAP[event.code];
      if (dir) S.keys[dir] = false;
    });

    canvas.addEventListener('mousedown', (event) => {
      EG.audio.unlock();
      if (S.phase !== 'play' || S.paused || S.frozen) return;
      const { x, y } = canvasPos(canvas, event);
      if (inRect(x, y, sim.WELL_RECT)) { sim.refill(); hooks.refreshHud(); return; }
      if (inRect(x, y, sim.STALL_RECT)) { sim.sell(); hooks.refreshHud(); return; }
      const id = plotAt(x, y);
      if (id >= 0) {
        sim.usePlot(id);
        hooks.refreshHud();
      }
    });
  }

  EG.input = { attach, plotAt, nearestPlotWithin };
})();
