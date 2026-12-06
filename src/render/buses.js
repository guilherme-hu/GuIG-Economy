/**
 * Ônibus do trânsito, montados com geometria simples (não há ônibus entre os modelos CC0 do projeto):
 * o urbano, comprido e de frente chata, e o escolar, amarelo, mais curto e de bico, com faixas pretas,
 * letreiro ESCOLAR, janelas separadas e braço de parada. Parado no ponto, o urbano liga o pisca-alerta
 * e o escolar abre o braço de parada e pisca as luzes vermelhas do teto.
 * Parte de trafficView.js. Modelos com a frente em +X, a direita (porta) em +Z e a origem no chão, no meio.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LOOK = {
  urbano: { body: 0xe9ecef, stripe: 0x2459b8, roof: 0xc9ced4, route: 'CENTRO' },
  escolar: { body: 0xf2b000, stripe: 0x141414 },
  glass: 0x1c2533,
  tire: 0x181818,
  trim: 0x2a2a2a,
  routeText: 0xffb020,
  stopSign: 0xd7261e,
  amber: 0xffa31a,
  red: 0xff2a1a,
  wheel: 0.5, // raio da roda
  floor: 0.35, // vão livre do chão até a carroceria
  blinkPeriod: 0.8, // s de um ciclo do pisca
};

/** Malhas instanciadas de um tipo de ônibus (`kind` de config.traffic.buses). `begin(segundos)`, `add(veículo)` por ônibus, `end()`. */
export function createBusBatch(scene, kind, capacity) {
  const parts = kind.school ? schoolBus(kind) : cityBus(kind);
  const base = instanced(scene, parts.body, capacity, true);
  const lit = instanced(scene, parts.lit, capacity, false); // só aparece com o ônibus parado
  const blink = instanced(scene, parts.blink, capacity, false); // idem, piscando
  const dummy = new THREE.Object3D();
  let count = 0;
  let litCount = 0;
  let blinkCount = 0;
  let blinkOn = false;

  const put = (meshes, i) => {
    for (const mesh of meshes) mesh.setMatrixAt(i, dummy.matrix);
  };
  return {
    begin(seconds) {
      count = litCount = blinkCount = 0;
      blinkOn = seconds % LOOK.blinkPeriod < LOOK.blinkPeriod / 2;
    },
    add(v) {
      dummy.position.set(v.x, 0, v.z);
      dummy.rotation.y = -v.heading;
      dummy.updateMatrix();
      put(base, count++);
      if (!v.halted) return;
      put(lit, litCount++);
      if (blinkOn) put(blink, blinkCount++);
    },
    end() {
      const finish = (meshes, n) => {
        for (const mesh of meshes) {
          mesh.count = n;
          mesh.instanceMatrix.needsUpdate = true;
        }
      };
      finish(base, count);
      finish(lit, litCount);
      finish(blink, blinkCount);
    },
  };
}

/** Ônibus urbano: caixa comprida, faixa colorida, janelão contínuo, duas portas à direita, letreiro de rota aceso. */
function cityBus({ length: L, width: W }) {
  const C = LOOK.urbano;
  const h = 2.7;
  const top = LOOK.floor + h;
  const body = parts();
  body.add(paint(C.body), new RoundedBoxGeometry(L, h, W, 2, 0.18).translate(0, LOOK.floor + h / 2, 0));
  body.add(paint(C.stripe), box(L + 0.02, 0.38, W + 0.02, 0, 0.95, 0));
  body.add(paint(C.stripe), box(L + 0.02, 0.1, W + 0.02, 0, 1.55, 0));
  body.add(paint(C.roof), box(2.6, 0.32, 1.6, -L * 0.12, top + 0.16, 0)); // ar-condicionado no teto
  body.add(glass(), box(L - 2.6, 0.95, W + 0.03, -0.5, 2.2, 0)); // janelão dos dois lados
  body.add(glass(), box(0.04, 1.55, W - 0.22, L / 2 + 0.01, 1.85, 0)); // para-brisa
  body.add(glass(), box(0.04, 0.8, W - 0.5, -L / 2 - 0.01, 2.25, 0)); // vidro de trás
  for (const x of [L / 2 - 1.1, -0.4]) body.add(glass(), box(1.1, 2.05, 0.04, x, 1.4, W / 2 + 0.02)); // portas
  body.add(paint(LOOK.trim), box(0.22, 0.38, W, L / 2, 0.5, 0));
  body.add(paint(LOOK.trim), box(0.22, 0.38, W, -L / 2, 0.5, 0));
  wheels(body, W, [L / 2 - 2.3, -L / 2 + 2.6]);
  body.add(sign(C.route, LOOK.routeText, 0x111111, true), plate(W - 0.5, 0.34).rotateY(Math.PI / 2).translate(L / 2 + 0.03, top - 0.25, 0));

  // Pisca-alerta: as quatro lanternas de canto.
  const blink = parts();
  for (const x of [L / 2 + 0.02, -L / 2 - 0.02]) for (const z of [W / 2 - 0.2, -W / 2 + 0.2]) blink.add(lamp(LOOK.amber), box(0.06, 0.18, 0.3, x, 0.95, z));
  return { body: body.list, lit: [], blink: blink.list };
}

/** Escolar: bico na frente, amarelo com faixas pretas, janelas separadas, letreiro ESCOLAR e braço de parada à esquerda. */
function schoolBus({ length: L, width: W }) {
  const C = LOOK.escolar;
  const hood = 1.6;
  const h = 2.5;
  const bodyX = -hood / 2; // a caixa de passageiros fica atrás do bico
  const bodyL = L - hood;
  const front = L / 2 - hood; // x da frente da caixa (onde fica o para-brisa)
  const top = LOOK.floor + h;
  const body = parts();
  body.add(paint(C.body), new RoundedBoxGeometry(bodyL, h, W, 2, 0.12).translate(bodyX, LOOK.floor + h / 2, 0));
  body.add(paint(C.body), new RoundedBoxGeometry(hood + 0.2, 1.15, W - 0.25, 2, 0.12).translate(L / 2 - hood / 2 - 0.1, LOOK.floor + 0.6, 0));
  body.add(paint(LOOK.trim), box(0.05, 0.6, 1.3, L / 2 + 0.01, 0.95, 0)); // grade do motor
  body.add(paint(LOOK.trim), box(0.22, 0.32, W, L / 2, 0.45, 0));
  body.add(paint(LOOK.trim), box(0.22, 0.32, W, -L / 2, 0.45, 0));
  // Faixas pretas na lateral, acima e abaixo do letreiro.
  for (const y of [1.08, 1.72]) body.add(paint(C.stripe), box(bodyL + 0.02, 0.08, W + 0.04, bodyX, y, 0));
  // Janelas separadas por colunas amarelas: o urbano tem janelão contínuo.
  const band = { y: 2.25, h: 0.78, from: -L / 2 + 0.5, to: front - 0.9 };
  body.add(glass(), box(band.to - band.from, band.h, W + 0.03, (band.to + band.from) / 2, band.y, 0));
  const windows = 6;
  for (let k = 0; k <= windows; k++) {
    const x = band.from + ((band.to - band.from) * k) / windows;
    body.add(paint(C.body), box(0.14, band.h, W + 0.06, x, band.y, 0));
  }
  body.add(glass(), box(0.7, 2.0, 0.04, front - 0.5, 1.4, W / 2 + 0.02)); // porta, à direita
  body.add(glass(), box(0.04, 1.0, W - 0.25, front + 0.01, 2.15, 0)); // para-brisa
  body.add(glass(), box(0.04, 0.7, W - 0.6, -L / 2 - 0.01, 2.25, 0)); // vidro de trás
  wheels(body, W, [L / 2 - 0.9, -L / 2 + 2.1]);
  // Letreiro ESCOLAR: nas duas laterais, entre as faixas, e em cima, na frente e atrás.
  const label = sign('ESCOLAR', C.body, C.stripe, false);
  body.add(label, plate(3.4, 0.5).translate(bodyX, 1.4, W / 2 + 0.03));
  body.add(label, plate(3.4, 0.5).rotateY(Math.PI).translate(bodyX, 1.4, -W / 2 - 0.03));
  body.add(label, plate(W - 0.5, 0.36).rotateY(Math.PI / 2).translate(front + 0.03, top - 0.22, 0));
  body.add(label, plate(W - 0.5, 0.36).rotateY(-Math.PI / 2).translate(-L / 2 - 0.03, top - 0.22, 0));
  // Luzes do teto, apagadas: âmbar na frente, vermelhas atrás.
  for (const z of [W / 2 - 0.35, -W / 2 + 0.35]) {
    body.add(paint(0x8a5a10), box(0.22, 0.16, 0.3, front + 0.02, top - 0.02, z));
    body.add(paint(0x6a1410), box(0.22, 0.16, 0.3, -L / 2 - 0.02, top - 0.02, z));
  }
  // Braço de parada fechado, colado na lateral esquerda.
  const armX = front - 1.6;
  body.add(paint(LOOK.stopSign), box(0.55, 0.55, 0.03, armX, 1.75, -W / 2 - 0.03));

  // Parado: o braço abre para fora (octógono vermelho) e as luzes vermelhas do teto piscam.
  const lit = parts();
  const octagon = new THREE.CylinderGeometry(0.32, 0.32, 0.04, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 2).rotateX(Math.PI / 8);
  lit.add(lamp(LOOK.stopSign), octagon.translate(armX, 1.75, -W / 2 - 0.45));
  lit.add(paint(0xf2f2f2), box(0.06, 0.1, 0.42, armX, 1.75, -W / 2 - 0.45)); // tarja branca do "PARE"
  const blink = parts();
  for (const z of [W / 2 - 0.35, -W / 2 + 0.35]) {
    blink.add(lamp(LOOK.red), box(0.24, 0.18, 0.32, -L / 2 - 0.03, top - 0.02, z));
    blink.add(lamp(LOOK.red), box(0.24, 0.18, 0.32, front + 0.03, top - 0.02, z));
  }
  return { body: body.list, lit: lit.list, blink: blink.list };
}

// --- peças -------------------------------------------------------------------------------------------

/** Junta geometrias por material, para virar uma malha instanciada por material. */
function parts() {
  const byMaterial = new Map();
  return {
    add(material, geometry) {
      if (!byMaterial.has(material)) byMaterial.set(material, []);
      byMaterial.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
    },
    get list() {
      return [...byMaterial].map(([material, geometries]) => ({ material, geometry: mergeGeometries(geometries) }));
    },
  };
}

function instanced(scene, list, capacity, shadow) {
  return list.map(({ material, geometry }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false; // as instâncias se espalham em volta do jogador
    mesh.castShadow = shadow;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });
}

function wheels(body, W, axles) {
  const tire = paint(LOOK.tire);
  for (const x of axles) {
    for (const z of [W / 2 - 0.2, -W / 2 + 0.2]) {
      body.add(tire, new THREE.CylinderGeometry(LOOK.wheel, LOOK.wheel, 0.32, 16).rotateX(Math.PI / 2).translate(x, LOOK.wheel, z));
    }
  }
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** Placa virada para +Z, para os letreiros. */
const plate = (w, h) => new THREE.PlaneGeometry(w, h);

// Materiais compartilhados entre os dois ônibus: a mesma cor vira o mesmo material.
const cache = new Map();
const memo = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
const paint = (color) => memo(`paint${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
const glass = () => memo('glass', () => new THREE.MeshStandardMaterial({ color: LOOK.glass, roughness: 0.15, metalness: 0.4 }));
const lamp = (color) => memo(`lamp${color}`, () => new THREE.MeshBasicMaterial({ color }));

/** Letreiro: texto numa textura de canvas. `glow` = aceso (letreiro de rota), que não escurece à noite. */
function sign(text, color, background, glow) {
  return memo(`sign${text}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const draw = () => {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = `#${new THREE.Color(background).getHexString()}`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
      ctx.font = '800 72px Manrope, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
      texture.needsUpdate = true;
    };
    draw();
    document.fonts?.ready.then(draw); // redesenha quando a Manrope terminar de carregar
    return glow ? new THREE.MeshBasicMaterial({ map: texture }) : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 });
  });
}
