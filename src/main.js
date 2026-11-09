import * as THREE from 'three';
import { ARM_A, ARM_B, CONVEYOR, DEMO_PRODUCTS, PRODUCT, PUSHER, STORAGE, TIMING, WEBCAM } from './config.js';
import { YoloMock } from './mock/yolo.js';
import { Esp32Depo } from './mock/esp32Depo.js';
import { StorageController } from './core/storage.js';
import { createArmPlant } from './scene/armPlant.js';
import { EventBus } from './core/eventBus.js';
import { Sim } from './core/sim.js';
import { LineController, STATES } from './core/stateMachine.js';
import { Esp32Line } from './mock/esp32Line.js';
import { createWorld } from './scene/world.js';
import { createFeed } from './scene/feed.js';
import { createPusher } from './scene/pusher.js';
import { createConveyor } from './scene/conveyor.js';
import { createPress } from './scene/press.js';
import { createSensors } from './scene/sensors.js';
import { createGates } from './scene/gates.js';
import { createBuffer } from './scene/buffer.js';
import { createArm } from './scene/arms.js';
import { createRacks } from './scene/racks.js';
import { createServerRoom } from './scene/serverRoom.js';
import { createEnergyFire } from './scene/energyFire.js';
import { createProduct } from './scene/product.js';
import { createPhysics } from './scene/physics.js';
import { createProductManager } from './scene/products.js';
import { createDashboard } from './ui/dashboard.js';

const { scene, camera, renderer, controls, M } = createWorld(document.body);

const parts = {
  feed: createFeed(scene, M),
  pusher: createPusher(scene, M),
  conveyor: createConveyor(scene, M),
  press: createPress(scene, M),
  sensors: createSensors(scene, M),
  gates: createGates(scene, M),
  buffer: createBuffer(scene, M),
  armA: createArm(scene, M, ARM_A),
  armB: createArm(scene, M, ARM_B),
  racks: createRacks(scene, M),
  server: createServerRoom(scene, M),
  energy: createEnergyFire(scene, M),
};

// Raf ve hatalı kutusu: Aşama 1'den kalan statik örnekler (sonraki aşamalarda akıştan gelecek)
function addStatic(x, y, z, opts) {
  const p = createProduct(M, opts);
  p.position.set(x, y, z);
  scene.add(p);
  return p;
}
DEMO_PRODUCTS.rack.forEach(({ cell }) => {
  const c = parts.racks.cells[cell];
  addStatic(c.x, c.y, c.z).rotation.y = STORAGE.racks.find((r) => r.id === cell[0]).rot;   // raf eksenine hizalı
});

// ---- Çekirdek + fizik
const sim = new Sim({ seed: 7 });
const bus = new EventBus(sim);
const physics = await createPhysics();
const products = createProductManager({ scene, M, physics, sim });

let beltNow = 0;       // fiziksel bant hızı (görsel dönüş için)
const hw = {
  irBlocked: () => physics.irBlocked(),
  setBelt: (v) => { beltNow = v; physics.setBeltSpeed(v); },
  setPusherAngle: (deg) => physics.setPaddleX(parts.pusher.setAngle(deg)),
  setGates: (okFrac, badFrac) => { physics.setGates(okFrac, badFrac); parts.gates.setGates(okFrac, badFrac); },
};
physics.setPaddleX(parts.pusher.paddleX(PUSHER.restAngleDeg), true);
physics.setGates(0, 0, true);
const firmware = new Esp32Line({ sim, bus, hw });

// ESP32 #2: kollar ve tampon sensörü. Kol fiziği (tutma/bırakma) armPlant'ta, görsel rig'de.
const plants = { A: createArmPlant({ spec: ARM_A, physics }), B: createArmPlant({ spec: ARM_B, physics }) };
const rigs = { A: parts.armA, B: parts.armB };
const hwDepo = {
  setArm: (id, q) => {
    plants[id].setAngles(q); plants[id].setGrip(q.grip);
    rigs[id].setAngles({ yaw: q.yaw, shoulder: q.shoulder, elbow: q.elbow, grip: q.grip, holdHalf: plants[id].held ? PRODUCT.size[0] / 2 : 0 });
  },
  gripHalf: (id) => plants[id].gripHalf(),
  bufferOccupied: () => physics.bufferOccupied(),
};
const depo = new Esp32Depo({ sim, bus, hw: hwDepo });
const vision = new YoloMock({ sim, camera: { snapshot: () => products.snapshot() } });
const line = new LineController({ sim, bus, vision });
const storage = new StorageController({ sim, bus });
line.feedGate = () => storage.canFeed();
sim.addSystem((dt) => firmware.step(dt));
sim.addSystem((dt) => depo.step(dt));

// Webcam görüntüsü: kafa konumundan IR noktasına bakan ikinci kamera (sağ alt pencere)
const wv = WEBCAM.view;
const inspectCam = new THREE.PerspectiveCamera(wv.fov, wv.size[0] / wv.size[1], wv.near, 300);
{
  const p = new THREE.Vector3(...WEBCAM.headPos), target = new THREE.Vector3(...WEBCAM.lookAt);
  inspectCam.position.copy(p).add(target.clone().sub(p).normalize().multiplyScalar(wv.forward));
  inspectCam.lookAt(target);
}

// IR ışığı: ışın kesikken LED yanar (görsel)
const irLedMat = parts.sensors.irLed;

let simSpeed = TIMING.simSpeed;
const dash = createDashboard({
  bus, line, sim, defectRate: products.defectRate, binStats: products.stats, wrongBin: products.wrongBin,
  getStorage: () => ({ ...storage.snapshot(), waiting: { A: depo.arms.A.waiting, B: depo.arms.B.waiting } }),
  getBox: () => {
    // Kamera noktasındaki ürünün 8 köşesini webcam kamerasına izdüşür, sınırlayıcı kutuyu al
    const snap = products.snapshot();
    const mesh = snap && products.meshOf(snap.rec);
    if (!mesh) return null;
    mesh.updateWorldMatrix(true, false);
    const [hx, hy, hz] = PRODUCT.size.map((v) => v / 2);
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const p = new THREE.Vector3(sx * hx, sy * hy, sz * hz).applyMatrix4(mesh.matrixWorld).project(inspectCam);
      const nx = (p.x + 1) / 2, ny = (1 - p.y) / 2;
      x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
    }
    return { x0, y0, x1, y1 };
  },
  onDefectRate: (r) => products.setDefectRate(r),
  onStartStop: () => (line.state === STATES.DURDU ? line.start() : line.stop()),
  onSpeed: (s) => { simSpeed = s; },
});

// ---- Ana döngü: sabit adımlı simülasyon
const rollerR = CONVEYOR.roller.outerRadius;

// count adım ilerlet, görselleri senkronla (render hariç)
function runSteps(count) {
  for (let i = 0; i < count; i++) {
    sim.step(TIMING.fixedStep);
    plants.A.step(); plants.B.step();
    physics.step(TIMING.fixedStep);
  }
  const simDt = count * TIMING.fixedStep;
  products.update(simDt);
  // Bant dokusu ve makaralar bant hızıyla döner
  const travel = beltNow * simDt;
  parts.conveyor.beltTexture.offset.x -= travel / 36;
  parts.gates.outBeltTexture.offset.x -= travel / 36;
  parts.conveyor.rollers.forEach((r) => { r.rotation.z -= travel / rollerR; });
  irLedMat.userData.set(firmware.irState);
}

function render() {
  dash.update();
  controls.update();
  renderer.render(scene, camera);
  // Webcam penceresi (sağ alt)
  const vx = innerWidth - wv.size[0] - wv.margin;
  renderer.setScissorTest(true);
  renderer.setViewport(vx, wv.margin, wv.size[0], wv.size[1]);
  renderer.setScissor(vx, wv.margin, wv.size[0], wv.size[1]);
  renderer.render(scene, inspectCam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
}

let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min((now - last) / 1000, 0.1) * simSpeed;
  last = now;
  const maxSteps = TIMING.maxStepsPerFrame * Math.max(1, simSpeed);
  const count = Math.min(Math.floor(acc / TIMING.fixedStep), maxSteps);
  acc = count === maxSteps ? 0 : acc - count * TIMING.fixedStep;   // geride kalınırsa sarkmayı at
  runSteps(count);
  render();
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__sim = {
    scene, camera, controls, parts, THREE, sim, bus, physics, line, firmware, depo, plants, products, storage,
    setSpeed: (s) => { simSpeed = s; },
    // Tarayıcı arka plandayken doğrulama için: saniye kadar eşzamanlı ilerlet ve çiz (0.25 sn'lik dilimlerle)
    advance(seconds) {
      const chunk = Math.round(0.25 / TIMING.fixedStep);
      let left = Math.round(seconds / TIMING.fixedStep);
      while (left > 0) { const n = Math.min(chunk, left); runSteps(n); left -= n; }
      render();
    },
  };
}
