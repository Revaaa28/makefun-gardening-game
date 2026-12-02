// render.js — canvas 2D drawing. One job: draw the garden from sim state.
// Ground, beds, crops at every stage, the glasshouse, the well, the stall
// and the gardener with the can in hand. It reads state; it never changes it.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});
  const { CROPS, stageOf } = EG.crops;
  const sim = EG.sim;

  // Deterministic ground decor (fixed seed 99): grass patches and flowers.
  const decor = (() => {
    const rng = sim.mulberry32(99);
    const patches = [];
    for (let i = 0; i < 110; i++) {
      patches.push({ x: rng() * 1280, y: rng() * 800, r: 14 + rng() * 42, light: rng() > 0.5 });
    }
    const flowers = [];
    const colors = ['#ffffff', '#ffd94d', '#ff9ecb', '#c9a7ff'];
    for (let i = 0; i < 46; i++) {
      flowers.push({ x: 16 + rng() * 1248, y: 110 + rng() * 660, c: colors[Math.floor(rng() * colors.length)] });
    }
    return { patches, flowers };
  })();

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawGround(g, S) {
    g.fillStyle = '#69a83e';
    g.fillRect(0, 0, 1280, 800);
    for (const p of decor.patches) {
      g.fillStyle = p.light ? 'rgba(255,255,210,0.05)' : 'rgba(20,60,10,0.07)';
      g.beginPath();
      g.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Dirt paths: the bed field and the yard band.
    g.fillStyle = '#b08b57';
    g.fillRect(315, 140, 640, 390);
    g.fillRect(40, 545, 1210, 170);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let x = 330; x < 940; x += 46) g.fillRect(x, 140, 3, 390);
    for (const f of decor.flowers) {
      g.fillStyle = f.c;
      g.beginPath();
      g.arc(f.x, f.y, 2.4, 0, Math.PI * 2);
      g.arc(f.x + 4, f.y + 2, 2, 0, Math.PI * 2);
      g.arc(f.x + 1, f.y + 4.4, 2, 0, Math.PI * 2);
      g.fill();
    }
  }

  function soilColor(moisture) {
    // Dry tan -> wet dark brown as moisture rises.
    const t = moisture / 100;
    const r = Math.round(150 - 62 * t);
    const gg = Math.round(112 - 48 * t);
    const b = Math.round(70 - 26 * t);
    return `rgb(${r},${gg},${b})`;
  }

  function drawPlot(g, S, id) {
    const plot = S.plots[id];
    const r = sim.plotRect(id);
    g.fillStyle = soilColor(plot.moisture);
    roundRect(g, r.x, r.y, r.w, r.h, 7);
    g.fill();
    g.strokeStyle = 'rgba(60,40,18,0.55)';
    g.lineWidth = 2;
    g.stroke();
    // Moisture bar along the plot's foot: blue fill = the water in the soil.
    g.fillStyle = 'rgba(0,0,0,0.30)';
    g.fillRect(r.x + 5, r.y + r.h - 9, r.w - 10, 4);
    g.fillStyle = plot.moisture < 10 ? '#e2483d' : '#5aa9e6';
    g.fillRect(r.x + 5, r.y + r.h - 9, (r.w - 10) * (plot.moisture / 100), 4);

    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 + 2;
    if (plot.crop) drawCrop(g, plot, cx, cy, Math.min(r.w, r.h));
    if (plot.fertilised && plot.crop) {
      g.fillStyle = '#a97e46';
      g.beginPath();
      g.arc(r.x + 10, r.y + 10, 3, 0, Math.PI * 2);
      g.arc(r.x + 18, r.y + 13, 2.4, 0, Math.PI * 2);
      g.arc(r.x + 13, r.y + 17, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    if (plot.weed) drawWeed(g, cx, cy);
    if (plot.pest && plot.crop) drawPest(g, cx + 16, cy - 14);
  }

  function drawCrop(g, plot, cx, cy, size) {
    const crop = CROPS[plot.crop];
    const growth = plot.growth;
    const stage = stageOf(growth);
    const s = 0.32 + 0.68 * (growth / 100); // plant scale with growth
    const u = size / 86; // unit scale vs an 86px plot

    if (stage === 0) {
      // Seeds: three small dots in the soil.
      g.fillStyle = '#e8dcc0';
      for (const [dx, dy] of [[-12, 2], [0, -4], [12, 2]]) {
        g.beginPath();
        g.arc(cx + dx * u, cy + dy * u, 3 * u, 0, Math.PI * 2);
        g.fill();
      }
      return;
    }

    g.save();
    g.translate(cx, cy);
    g.scale(s * u, s * u);
    if (crop.shape === 'leaf') drawLeafy(g, crop.color);
    else if (crop.shape === 'vine') drawVine(g, stage);
    else if (crop.shape === 'bush') drawBush(g, stage);
    else if (crop.shape === 'stalk') drawStalk(g, stage);
    else if (crop.shape === 'mound') drawMound(g, stage);
    else if (crop.shape === 'root') drawRootTop(g, crop.color, stage);
    g.restore();

    if (stage === 4) {
      // Ready: a soft ring and sparkles, so ripe crops read at a glance.
      g.strokeStyle = 'rgba(255,233,163,0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffe9a3';
      for (const [dx, dy] of [[-24, -20], [22, -26], [26, 14], [-26, 16]]) {
        const x = cx + dx * u;
        const y = cy + dy * u;
        g.beginPath();
        g.moveTo(x, y - 5);
        g.lineTo(x + 1.8, y - 1.8);
        g.lineTo(x + 5, y);
        g.lineTo(x + 1.8, y + 1.8);
        g.lineTo(x, y + 5);
        g.lineTo(x - 1.8, y + 1.8);
        g.lineTo(x - 5, y);
        g.lineTo(x - 1.8, y - 1.8);
        g.closePath();
        g.fill();
      }
    }
  }

  function drawLeafy(g, color) {
    g.fillStyle = color;
    for (const [dx, dy, r] of [[0, 6, 17], [-13, 2, 13], [13, 2, 13], [-7, -8, 11], [7, -8, 11], [0, -13, 10]]) {
      g.beginPath();
      g.arc(dx, dy, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.arc(-5, -6, 8, 0, Math.PI * 2);
    g.fill();
  }

  function drawVine(g, stage) {
    g.strokeStyle = '#4e8f3e';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-16, 16);
    g.quadraticCurveTo(-4, -14, 8, 8);
    g.quadraticCurveTo(14, 20, 20, -8);
    g.stroke();
    g.fillStyle = '#63b04b';
    for (const [dx, dy] of [[-12, -2], [-2, -12], [8, -2], [14, 8], [-8, 10]]) {
      g.beginPath();
      g.ellipse(dx, dy, 7, 4.4, 0.6, 0, Math.PI * 2);
      g.fill();
    }
    if (stage >= 2) {
      g.fillStyle = '#a8d97c';
      for (const [dx, dy] of [[-4, 4], [10, -8]]) {
        g.beginPath();
        g.ellipse(dx, dy, 4, 8, 0.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawBush(g, stage) {
    g.fillStyle = '#3f7d33';
    for (const [dx, dy, r] of [[0, 4, 19], [-14, 0, 13], [14, 0, 13], [0, -10, 13]]) {
      g.beginPath();
      g.arc(dx, dy, r, 0, Math.PI * 2);
      g.fill();
    }
    if (stage >= 3) {
      g.fillStyle = '#e2483d';
      for (const [dx, dy] of [[-11, 2], [9, -6], [13, 9], [-3, 12], [2, -14]]) {
        g.beginPath();
        g.arc(dx, dy, 5.4, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(-12, 0, 1.8, 0, Math.PI * 2);
      g.arc(8, -8, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawStalk(g, stage) {
    g.strokeStyle = '#5da244';
    g.lineWidth = 4.4;
    for (const dx of [-13, 0, 13]) {
      g.beginPath();
      g.moveTo(dx, 18);
      g.quadraticCurveTo(dx + 3, -4, dx, -22);
      g.stroke();
      g.fillStyle = '#6fbf57';
      g.beginPath();
      g.ellipse(dx - 6, -4, 8, 3.4, -0.7, 0, Math.PI * 2);
      g.ellipse(dx + 6, -12, 8, 3.4, 0.7, 0, Math.PI * 2);
      g.fill();
    }
    if (stage >= 3) {
      g.fillStyle = '#f2c531';
      for (const dx of [-13, 1, 13]) {
        g.beginPath();
        g.ellipse(dx + 2, -6, 4.4, 9, 0.25, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawMound(g, stage) {
    g.fillStyle = '#7c5a36';
    g.beginPath();
    g.ellipse(0, 10, 24, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#4e8f3e';
    g.lineWidth = 3.4;
    for (const dx of [-14, 0, 14]) {
      g.beginPath();
      g.moveTo(dx, 6);
      g.quadraticCurveTo(dx - 6, -8, dx - 10, -12);
      g.stroke();
    }
    g.fillStyle = '#63b04b';
    for (const [dx, dy] of [[-10, -8], [6, -12], [16, -4]]) {
      g.beginPath();
      g.ellipse(dx, dy, 7, 4, 0.5, 0, Math.PI * 2);
      g.fill();
    }
    if (stage >= 3) {
      g.fillStyle = '#e07b26';
      for (const [dx, dy, r] of [[-13, 10, 8.6], [10, 12, 10], [20, 6, 6.6]]) {
        g.beginPath();
        g.arc(dx, dy, r, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.arc(7, 8, 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawRootTop(g, color, stage) {
    g.strokeStyle = '#4e8f3e';
    g.lineWidth = 3.4;
    for (const dx of [-10, 0, 10]) {
      g.beginPath();
      g.moveTo(dx, 10);
      g.quadraticCurveTo(dx + 2, -4, dx + (dx === 0 ? 0 : dx * 0.5), -14);
      g.stroke();
    }
    g.fillStyle = '#63b04b';
    for (const [dx, dy] of [[-11, -8], [0, -14], [11, -8]]) {
      g.beginPath();
      g.ellipse(dx, dy, 7.4, 4.2, 0.4, 0, Math.PI * 2);
      g.fill();
    }
    if (stage >= 3) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-6, 8);
      g.lineTo(6, 8);
      g.lineTo(0, 20);
      g.closePath();
      g.fill();
    }
  }

  function drawWeed(g, cx, cy) {
    g.strokeStyle = '#6e7f4a';
    g.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, cy + 8);
      g.lineTo(cx + Math.cos(a) * 15, cy + 8 + Math.sin(a) * 13 - 6);
      g.stroke();
    }
    g.fillStyle = '#87986a';
    g.beginPath();
    g.arc(cx, cy + 4, 6, 0, Math.PI * 2);
    g.fill();
  }

  function drawPest(g, x, y) {
    g.strokeStyle = '#5b3a75';
    g.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s * 8, y - 6);
      g.moveTo(x, y + 2);
      g.lineTo(x + s * 9, y + 3);
      g.stroke();
    }
    g.fillStyle = '#7d4fa3';
    g.beginPath();
    g.ellipse(x, y, 7, 5.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x - 2.4, y - 1.6, 1.4, 0, Math.PI * 2);
    g.arc(x + 2.4, y - 1.6, 1.4, 0, Math.PI * 2);
    g.fill();
  }

  function drawBeds(g, S) {
    for (let bed = 0; bed < 6; bed++) {
      const o = sim.bedOrigin(bed);
      g_fillWood(g, o.x - 6, o.y - 6, 202, 182);
    }
    for (let id = 0; id < 24; id++) drawPlot(g, S, id);
  }

  function g_fillWood(g, x, y, w, h) {
    g.fillStyle = '#8a6134';
    roundRect(g, x, y, w, h, 9);
    g.fill();
    g.strokeStyle = '#6e4a24';
    g.lineWidth = 3;
    g.stroke();
  }

  function drawGreenhouse(g, S) {
    const x = 990, y = 150, w = 250, h = 170;
    g.fillStyle = 'rgba(168,216,234,0.30)';
    roundRect(g, x, y, w, h, 10);
    g.fill();
    drawPlot(g, S, 24);
    drawPlot(g, S, 25);
    g.strokeStyle = 'rgba(90,130,150,0.85)';
    g.lineWidth = 3;
    roundRect(g, x, y, w, h, 10);
    g.stroke();
    g.beginPath();
    g.moveTo(x + w / 2, y);
    g.lineTo(x + w / 2, y + h);
    g.moveTo(x, y + h / 2);
    g.lineTo(x + w, y + h / 2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(x + 26, y + h - 12);
    g.lineTo(x + 92, y + 12);
    g.lineTo(x + 122, y + 12);
    g.lineTo(x + 56, y + h - 12);
    g.closePath();
    g.fill();
    label(g, x + w / 2, y + h + 16, 'GREENHOUSE — any crop, any season');
  }

  function label(g, cx, y, text) {
    g.font = 'bold 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(28,24,12,0.7)';
    g.strokeText(text, cx, y);
    g.fillStyle = '#fff7dd';
    g.fillText(text, cx, y);
  }

  function drawWell(g, S) {
    const r = sim.WELL_RECT;
    const cx = r.x + r.w / 2;
    g.fillStyle = '#8d8d94';
    g.beginPath();
    g.ellipse(cx, r.y + 92, 46, 40, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3f7fbf';
    g.beginPath();
    g.ellipse(cx, r.y + 90, 33, 28, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(cx - 9, r.y + 82, 11, 7, -0.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6e4a24';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(cx - 44, r.y + 96);
    g.lineTo(cx - 44, r.y + 34);
    g.moveTo(cx + 44, r.y + 96);
    g.lineTo(cx + 44, r.y + 34);
    g.stroke();
    g.fillStyle = '#b03a30';
    g.beginPath();
    g.moveTo(cx - 56, r.y + 38);
    g.lineTo(cx, r.y + 4);
    g.lineTo(cx + 56, r.y + 38);
    g.closePath();
    g.fill();
    label(g, cx, r.y + r.h + 16, 'WELL — refill (E)');
  }

  function drawCompostBin(g, S) {
    const r = sim.COMPOST_RECT;
    g.fillStyle = '#7a5c38';
    roundRect(g, r.x, r.y + 18, r.w, r.h - 18, 6);
    g.fill();
    g.strokeStyle = '#5d4426';
    g.lineWidth = 2.4;
    for (const dy of [38, 58, 78]) {
      g.beginPath();
      g.moveTo(r.x + 4, r.y + dy);
      g.lineTo(r.x + r.w - 4, r.y + dy);
      g.stroke();
    }
    g.fillStyle = '#5e7d35';
    g.beginPath();
    g.ellipse(r.x + r.w / 2, r.y + 22, 34, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#86a860';
    g.beginPath();
    g.ellipse(r.x + r.w / 2 - 10, r.y + 17, 15, 7, 0, 0, Math.PI * 2);
    g.fill();
    label(g, r.x + r.w / 2, r.y + r.h + 16, `COMPOST · ${S.compost} ready`);
  }

  function drawStall(g, S) {
    const r = sim.STALL_RECT;
    const cx = r.x + r.w / 2;
    g.fillStyle = '#8a6134';
    g.fillRect(r.x + 8, r.y + 74, r.w - 16, r.h - 74);
    g.fillStyle = '#a4743e';
    g.fillRect(r.x + 2, r.y + 62, r.w - 4, 16);
    // Four white produce dots on the counter.
    g.fillStyle = '#f5efdd';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(r.x + 34 + i * 42, r.y + 68, 6.4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#6e4a24';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(r.x + 14, r.y + 66);
    g.lineTo(r.x + 14, r.y + 16);
    g.moveTo(r.x + r.w - 14, r.y + 66);
    g.lineTo(r.x + r.w - 14, r.y + 16);
    g.stroke();
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? '#c33d31' : '#f3e9d2';
      g.beginPath();
      g.moveTo(r.x - 4 + i * 33, r.y + 18);
      g.lineTo(r.x - 4 + (i + 1) * 33, r.y + 18);
      g.lineTo(r.x + 4 + (i + 1) * 33, r.y - 4);
      g.lineTo(r.x + 4 + i * 33, r.y - 4);
      g.closePath();
      g.fill();
    }
    const value = EG.economy.basketValue(S.basket);
    if (value > 0) {
      g.fillStyle = 'rgba(28,24,12,0.82)';
      const text = `Basket worth ${value}c`;
      g.font = 'bold 14px system-ui, sans-serif';
      const w = g.measureText(text).width + 18;
      roundRect(g, cx - w / 2, r.y + 88, w, 24, 6);
      g.fill();
      g.fillStyle = '#ffe9a3';
      g.textAlign = 'center';
      g.fillText(text, cx, r.y + 105);
    }
    label(g, cx, r.y + r.h + 16, 'MARKET STALL — sell (Q)');
  }

  function drawGardener(g, S) {
    const gr = S.gardener;
    const bob = Math.sin(gr.walk) * 2.2;
    const x = gr.x;
    const y = gr.y + bob;
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.20)';
    g.beginPath();
    g.ellipse(x, gr.y + 24, 17, 6, 0, 0, Math.PI * 2);
    g.fill();
    // Legs (overalls) with a walk swing.
    const swing = Math.sin(gr.walk) * 5;
    g.fillStyle = '#33549e';
    g.fillRect(x - 9, y + 8, 7, 15 + swing * 0.4);
    g.fillRect(x + 2, y + 8, 7, 15 - swing * 0.4);
    // Body: blue overalls with a red shirt stripe.
    g.fillStyle = '#3f66b5';
    roundRect(g, x - 11, y - 12, 22, 23, 6);
    g.fill();
    g.fillStyle = '#c33d31';
    g.fillRect(x - 11, y - 12, 22, 6);
    // Head.
    g.fillStyle = '#eec39a';
    g.beginPath();
    g.arc(x, y - 22, 9.4, 0, Math.PI * 2);
    g.fill();
    // Straw hat: wide brim + dome.
    g.fillStyle = '#e3c169';
    g.beginPath();
    g.ellipse(x, y - 27, 15.5, 4.6, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(x, y - 30, 8, 5.4, 0, Math.PI, Math.PI * 2);
    g.fill();
    // Arm + watering can on the facing side; the blue fill is the can's level.
    const dir = gr.face;
    const canX = x + dir * 19;
    const canY = y - 2;
    g.strokeStyle = '#eec39a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + dir * 9, y - 6);
    g.lineTo(canX, canY);
    g.stroke();
    g.fillStyle = '#71879b';
    roundRect(g, canX - 9, canY - 7, 18, 15, 3.4);
    g.fill();
    const level = S.water / 100;
    g.fillStyle = '#5aa9e6';
    const lh = 11 * level;
    g.fillRect(canX - 6.6, canY + 5.4 - lh, 13.2, lh);
    g.strokeStyle = '#71879b';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(canX + dir * 9, canY - 3);
    g.lineTo(canX + dir * 15, canY + 2);
    g.stroke();
  }

  const WEATHER_TINTS = {
    Rain: 'rgba(70,90,140,0.10)',
    Heat: 'rgba(255,170,60,0.08)',
    Frost: 'rgba(190,220,255,0.20)',
    Snow: 'rgba(255,255,255,0.22)',
    Wind: 'rgba(255,255,255,0.05)',
    Clear: null,
  };

  function draw(g, S) {
    drawGround(g, S);
    drawBeds(g, S);
    drawGreenhouse(g, S);
    drawWell(g, S);
    drawCompostBin(g, S);
    drawStall(g, S);
    drawGardener(g, S);
    EG.feel.draw(g);
    const tint = WEATHER_TINTS[S.weather];
    if (tint) {
      g.fillStyle = tint;
      g.fillRect(0, 0, 1280, 800);
    }
  }

  EG.render = { draw };
})();
