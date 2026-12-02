// feel.js — particles and floating text. Presentation only.
// One job: make actions answer at once — a burst of leaves when you plant,
// gold sparks when you harvest, droplets when you water, and small "+N"
// labels that rise and fade. It never touches game state.
(function () {
  'use strict';

  const EG = (window.EG = window.EG || {});

  const particles = [];
  const floats = [];

  function burst(x, y, color, count, spread, up) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 20 + Math.random() * (spread || 60);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (up || 30),
        life: 0.55 + Math.random() * 0.4,
        age: 0,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function droplets(x, y, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - 6 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 16,
        vy: 60 + Math.random() * 50,
        life: 0.4 + Math.random() * 0.25,
        age: 0,
        size: 2 + Math.random() * 2,
        color: '#5aa9e6',
      });
    }
  }

  function floatText(x, y, text, color) {
    floats.push({ x, y, text, color: color || '#ffe9a3', age: 0, life: 1.15 });
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      p.vy += 130 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.age += dt;
      if (f.age >= f.life) { floats.splice(i, 1); continue; }
      f.y -= 26 * dt;
    }
  }

  function draw(g) {
    for (const p of particles) {
      const a = 1 - p.age / p.life;
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.font = 'bold 15px system-ui, sans-serif';
    g.textAlign = 'center';
    for (const f of floats) {
      const a = 1 - f.age / f.life;
      g.globalAlpha = Math.max(0, a);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30,25,10,0.65)';
      g.strokeText(f.text, f.x, f.y);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
  }

  function clearAll() {
    particles.length = 0;
    floats.length = 0;
  }

  EG.feel = { burst, droplets, floatText, update, draw, clearAll };
})();
