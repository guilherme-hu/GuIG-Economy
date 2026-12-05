/**
 * Gotas de chuva na lente/viseira em Canvas 2D sobre o jogo (abaixo do HUD e do celular).
 * Atrapalha a visibilidade da pista com gotas aderidas, gotas escorrendo com rastro e névoa nas bordas.
 * Pool fixo (sem alocações por frame); respeita o modo de resolução 'leve'.
 */
export function createRainOverlay(root, { maxDrops = 85 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ui rain-overlay';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.visible = 'false';
  root.prepend(canvas);

  const ctx = canvas.getContext('2d');
  const drops = Array.from({ length: maxDrops }, () => ({
    active: false, x: 0, y: 0, r: 0, vy: 0, vx: 0, age: 0, life: 1, sliding: false, trail: 0, phase: 0,
  }));

  let width = 1;
  let height = 1;
  let visible = false;
  let qualityScale = 1;
  let spawnDebt = 0;
  let nextSlot = 0;
  let clock = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, qualityScale < 1 ? 0.75 : 1.1);
    width = Math.max(1, Math.round(innerWidth * dpr));
    height = Math.max(1, Math.round(innerHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }
  resize();
  addEventListener('resize', resize);

  function spawn(intensity, speedRatio) {
    const cap = Math.max(12, Math.round(maxDrops * qualityScale * Math.max(0.25, intensity)));
    let slot = null;
    for (let i = 0; i < cap; i++) {
      const idx = (nextSlot + i) % cap;
      if (!drops[idx].active) {
        slot = drops[idx];
        nextSlot = (idx + 1) % cap;
        break;
      }
    }
    if (!slot) {
      slot = drops[nextSlot % cap];
      nextSlot = (nextSlot + 1) % cap;
    }
    const scale = Math.min(width, height) / 720;
    const large = Math.random() < 0.32 + speedRatio * 0.18;
    const r = (large ? 6.5 + Math.random() * 8.5 : 2.5 + Math.random() * 4.5) * scale;
    slot.active = true;
    slot.x = Math.random() * width;
    slot.y = large ? Math.random() * height * 0.75 : Math.random() * height;
    slot.r = r;
    slot.sliding = large;
    slot.vy = large ? (45 + Math.random() * 95 + speedRatio * 55) * scale : 0;
    slot.vx = (Math.random() - 0.5) * 14 * scale;
    slot.age = 0;
    slot.life = large ? 2.8 + Math.random() * 3.2 : 2.4 + Math.random() * 3.6;
    slot.trail = 0;
    slot.phase = Math.random() * Math.PI * 2;
  }

  function drawDrop(d, alpha, night) {
    const stretch = d.sliding ? 1 + Math.min(0.65, d.vy / 260) : 1;
    const rx = d.r;
    const ry = d.r * stretch;

    // Rastro úmido deixado por gotas escorrendo.
    if (d.sliding && d.trail > 2) {
      const grad = ctx.createLinearGradient(d.x, d.y - d.trail, d.x, d.y);
      grad.addColorStop(0, 'rgba(205, 222, 240, 0)');
      grad.addColorStop(1, `rgba(210, 226, 244, ${(0.18 * alpha).toFixed(3)})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.2, rx * 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x - d.vx * 0.08, d.y - d.trail);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(d.x, d.y);

    // Sombra sutil sob a gota para dar volume sobre o asfalto ou o céu.
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.12, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(12, 20, 34, ${(0.24 * alpha).toFixed(3)})`;
    ctx.fill();

    // Corpo translúcido embaçando a visão atrás da gota.
    const body = ctx.createRadialGradient(-rx * 0.25, -ry * 0.28, rx * 0.1, 0, 0, Math.max(rx, ry));
    const tint = night > 0.45 ? '175, 198, 228' : '212, 226, 240';
    body.addColorStop(0, `rgba(255, 255, 255, ${(0.34 * alpha).toFixed(3)})`);
    body.addColorStop(0.55, `rgba(${tint}, ${(0.28 * alpha).toFixed(3)})`);
    body.addColorStop(1, `rgba(${tint}, ${(0.44 * alpha).toFixed(3)})`);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = body;
    ctx.fill();

    // Borda refratada na parte inferior da gota.
    ctx.strokeStyle = `rgba(240, 248, 255, ${(0.45 * alpha).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, rx * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0.25, Math.PI - 0.25);
    ctx.stroke();

    // Brilho especular pontual.
    ctx.beginPath();
    ctx.arc(-rx * 0.32, -ry * 0.3, Math.max(0.8, rx * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.72 * alpha).toFixed(3)})`;
    ctx.fill();

    ctx.restore();
  }

  function clear() {
    for (const d of drops) d.active = false;
    spawnDebt = 0;
    ctx.clearRect(0, 0, width, height);
  }

  return {
    setVisible(show) {
      if (visible === !!show) return;
      visible = !!show;
      if (!visible) {
        canvas.dataset.visible = 'false';
        clear();
      }
    },

    setQuality(resolution) {
      qualityScale = resolution === 'leve' ? 0.5 : 1;
      resize();
    },

    clear,

    update(dt, { intensity = 0, speed = 0, steer = 0, night = 0, running = true } = {}) {
      if (!visible || intensity <= 0.01) {
        if (canvas.dataset.visible === 'true') {
          canvas.dataset.visible = 'false';
          clear();
        }
        return;
      }
      if (canvas.dataset.visible !== 'true') canvas.dataset.visible = 'true';
      if (!running) return;

      clock += dt;
      const speedRatio = Math.min(1, Math.abs(speed) / 28);
      spawnDebt += (16 + speedRatio * 24) * intensity * qualityScale * dt;
      while (spawnDebt >= 1) {
        spawn(intensity, speedRatio);
        spawnDebt--;
      }

      ctx.clearRect(0, 0, width, height);

      // Leve embaçamento/vinheta úmida de viseira nas bordas da tela.
      const cx = width / 2;
      const cy = height / 2;
      const rad = Math.hypot(cx, cy);
      const mist = ctx.createRadialGradient(cx, cy, rad * 0.32, cx, cy, rad);
      const mistRgb = night > 0.5 ? '28, 42, 68' : '155, 176, 198';
      mist.addColorStop(0, `rgba(${mistRgb}, ${(0.04 * intensity).toFixed(3)})`);
      mist.addColorStop(0.75, `rgba(${mistRgb}, ${(0.14 * intensity).toFixed(3)})`);
      mist.addColorStop(1, `rgba(${mistRgb}, ${(0.28 * intensity).toFixed(3)})`);
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, width, height);

      const scale = Math.min(width, height) / 720;
      for (const d of drops) {
        if (!d.active) continue;
        d.age += dt;
        if (d.age >= d.life || d.y - d.trail > height + d.r * 2) {
          d.active = false;
          continue;
        }
        // Gotas pequenas podem engrossar e começar a escorrer.
        if (!d.sliding && d.age > d.life * 0.45 && d.r > 4.8 * scale && Math.random() < 1.2 * dt) {
          d.sliding = true;
          d.vy = (35 + Math.random() * 55) * scale;
        }
        if (d.sliding) {
          d.vy = Math.min(280 * scale, d.vy + (55 + speedRatio * 45) * scale * dt);
          const wobble = Math.sin(clock * 4 + d.phase) * 14 * scale;
          d.x += (d.vx + wobble - steer * 26 * speedRatio * scale) * dt;
          d.y += d.vy * dt;
          d.trail = Math.min(d.r * 9, d.trail + d.vy * dt * 0.55);
        }
        const fadeIn = Math.min(1, d.age / 0.14);
        const fadeOut = Math.min(1, (d.life - d.age) / 0.55);
        const alpha = fadeIn * fadeOut * Math.min(1, 0.35 + intensity * 0.65);
        drawDrop(d, alpha, night);
      }
    },
  };
}
