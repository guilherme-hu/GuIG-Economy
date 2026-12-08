/**
 * Chuva 3D ao redor da moto/câmera: um único `THREE.LineSegments` pré-alocado (1 draw call, zero alocação por frame).
 * Os filetes ficam num volume que acompanha o foco e inclinam conforme a velocidade da moto.
 */
import * as THREE from 'three';

const BOX = { width: 52, height: 22, fallMin: 24, fallMax: 34, lenMin: 0.65, lenMax: 1.25, windX: 1.6, windZ: 0.9 };

export function createRainView({ scene, count = 900 }) {
  const positions = new Float32Array(count * 6);
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  const zs = new Float32Array(count);
  const speeds = new Float32Array(count);
  const lengths = new Float32Array(count);

  // Distribuição inicial determinística (sem Math.random, só para espalhar bem os filetes no volume).
  let s = 20261116;
  const next = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    xs[i] = (next() - 0.5) * BOX.width;
    ys[i] = next() * BOX.height;
    zs[i] = (next() - 0.5) * BOX.width;
    speeds[i] = BOX.fallMin + next() * (BOX.fallMax - BOX.fallMin);
    lengths[i] = BOX.lenMin + next() * (BOX.lenMax - BOX.lenMin);
  }

  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attr);
  const material = new THREE.LineBasicMaterial({ color: 0xc9d9ec, transparent: true, opacity: 0, depthWrite: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  let qualityScale = 1;
  const half = BOX.width / 2;

  return {
    setQuality(resolution) {
      qualityScale = resolution === 'leve' ? 0.55 : 1;
    },

    update(dt, { intensity = 0, focus, bike, night = 0, visible = true }) {
      const show = visible && intensity > 0.01 && !!focus;
      lines.visible = show;
      if (!show) return;

      const active = Math.min(count, Math.max(1, Math.round(count * qualityScale * intensity)));
      geometry.setDrawRange(0, active * 2);
      material.opacity = intensity * (0.28 + night * 0.18);
      material.color.setHex(night > 0.4 ? 0xdbe8f8 : 0xbfd0e3);

      // Inclinação do filete: vento leve + deslocamento aparente pela velocidade da moto.
      const speed = bike ? Math.min(28, Math.abs(bike.speed)) : 0;
      const hx = bike ? Math.cos(bike.heading) : 1;
      const hz = bike ? Math.sin(bike.heading) : 0;
      const tiltX = BOX.windX * 0.04 - hx * speed * 0.015;
      const tiltZ = BOX.windZ * 0.04 - hz * speed * 0.015;
      const cx = focus.x;
      const cz = focus.z;

      for (let i = 0; i < active; i++) {
        let y = ys[i] - speeds[i] * dt;
        if (y < 0) y = ((y % BOX.height) + BOX.height) % BOX.height;
        ys[i] = y;

        let x = xs[i] + BOX.windX * dt;
        let z = zs[i] + BOX.windZ * dt;
        // Mantém cada gota dentro da caixa centrada em (cx, cz), sem saltos visíveis.
        x = cx + wrap(x - cx, half);
        z = cz + wrap(z - cz, half);
        xs[i] = x;
        zs[i] = z;

        const len = lengths[i];
        const j = i * 6;
        positions[j] = x;
        positions[j + 1] = y;
        positions[j + 2] = z;
        positions[j + 3] = x - tiltX * len;
        positions[j + 4] = y + len;
        positions[j + 5] = z - tiltZ * len;
      }
      attr.needsUpdate = true;
    },
  };
}

function wrap(delta, half) {
  const span = half * 2;
  let v = ((delta + half) % span + span) % span;
  return v - half;
}
