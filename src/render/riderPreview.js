/**
 * Preview animado no estilo GIF do entregador pilotando a moto do Rapidão,
 * usado na página inicial (`menu`). Pausa automaticamente quando o menu não está visível.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildBike } from './bikeView.js';

export function createRiderPreview(canvas) {
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return { start() {}, stop() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 60);
  camera.position.set(2.4, 1.55, 2.35);
  camera.lookAt(0, 0.72, 0);

  scene.add(new THREE.HemisphereLight(0xffe6cc, 0x262938, 1.35));
  const key = new THREE.DirectionalLight(0xfff1de, 1.8);
  key.position.set(4, 6, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x06c167, 0.8);
  rim.position.set(-3, 2, -3);
  scene.add(rim);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x22252f, roughness: 0.92 }),
  );
  road.rotation.x = -Math.PI / 2;
  scene.add(road);

  const stripeGeo = new THREE.PlaneGeometry(0.9, 0.1);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f6 });
  const stripes = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(stripeGeo, stripeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(-5 + i * 2.5, 0.01, 0);
    scene.add(m);
    return m;
  });

  const bikeRoot = new THREE.Group();
  const tilt = new THREE.Group();
  bikeRoot.add(tilt);
  scene.add(bikeRoot);
  const wheels = buildBike(tilt);

  new GLTFLoader().load(import.meta.env.BASE_URL + 'assets/models/characters/character-male-a.glb', (gltf) => {
    const rider = gltf.scene;
    rider.scale.setScalar(2.4);
    rider.rotation.y = Math.PI / 2;
    rider.position.set(-0.3, 0.42, 0);
    const clip = gltf.animations.find((a) => a.name === 'drive');
    if (clip) {
      const mixer = new THREE.AnimationMixer(rider);
      mixer.clipAction(clip).play();
      mixer.update(0);
    }
    tilt.add(rider);
  });

  let raf = null;
  let last = 0;
  let clock = 0;
  let sizeW = 0;
  let sizeH = 0;

  // canvas.width já vem multiplicado pelo devicePixelRatio: compara com o último tamanho em CSS
  function resize() {
    const w = canvas.clientWidth || 320;
    const h = canvas.clientHeight || 200;
    if (w !== sizeW || h !== sizeH) {
      sizeW = w;
      sizeH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;

    resize();
    const spin = -clock * 14;
    wheels[0].rotation.z = spin;
    wheels[1].rotation.z = spin;
    tilt.rotation.x = Math.sin(clock * 2.1) * 0.09;
    bikeRoot.position.y = Math.sin(clock * 9) * 0.012;
    for (const s of stripes) {
      s.position.x -= dt * 7.5;
      if (s.position.x < -6.25) s.position.x += 12.5;
    }
    renderer.render(scene, camera);
  }

  return {
    start() {
      if (raf !== null) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      if (raf === null) return;
      cancelAnimationFrame(raf);
      raf = null;
    },
  };
}
