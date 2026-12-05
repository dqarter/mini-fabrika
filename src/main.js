import * as THREE from 'three';
import { ARM, CONVEYOR, PRODUCT, PUSHER, TIMING, WEBCAM } from './config.js';
import { ArmController } from './core/armController.js';
import { EventBus } from './core/eventBus.js';
import { Sim } from './core/sim.js';
import { LineController, STATES } from './core/stateMachine.js';
import { Esp32Arm } from './mock/esp32Arm.js';
import { Esp32Line } from './mock/esp32Line.js';
import { YoloMock } from './mock/yolo.js';
import { createArmPlant } from './scene/armPlant.js';
import { createArm } from './scene/arms.js';
import { createConveyor } from './scene/conveyor.js';
import { createPhysics } from './scene/physics.js';
import { createProductManager } from './scene/products.js';
import { createPusher } from './scene/pusher.js';
import { createRoom } from './scene/room.js';
import { createSensors } from './scene/sensors.js';
import { createStations } from './scene/stations.js';
import { createWorld } from './scene/world.js';
import { createDashboard } from './ui/dashboard.js';

const { scene, camera, renderer, controls, M } = createWorld(document.body);

const parts = {
  conveyor: createConveyor(scene, M),
  pusher: createPusher(scene, M),
  sensors: createSensors(scene, M),
  stations: createStations(scene, M),
  arm: createArm(scene, M),
  room: createRoom(scene, M),
};

// ---- Çekirdek + fizik (tests/plantHarness.js ile aynı bağlantı)
const sim = new Sim({ seed: 7 });
const bus = new EventBus(sim);
const physics = await createPhysics();
let line = null;
const products = createProductManager({ scene, M, physics, sim, isRunning: () => line.running });

// ESP32 #1: hat (bant, istasyon IR'ı, itici, cep IR'ı) ve kol
let beltNow = 0;       // fiziksel bant hızı (görsel dönüş için)
physics.setPaddleZ(parts.pusher.setAngle(PUSHER.restAngleDeg), true);
const fwLine = new Esp32Line({
  sim, bus,
  hw: {
    irBlocked: () => physics.irBlocked(),
    pocketOccupied: () => physics.pocketOccupied(),
    setBelt: (v) => { beltNow = v; physics.setBeltSpeed(v); },
    setPusherAngle: (deg) => physics.setPaddleZ(parts.pusher.setAngle(deg)),
  },
});
const plant = createArmPlant({ physics });
const fwArm = new Esp32Arm({
  sim, bus,
  hw: {
    setArm: (q) => {
      plant.setAngles(q); plant.setGrip(q.grip);
      parts.arm.setAngles({ ...q, holdHalf: plant.held ? PRODUCT.size[0] / 2 : 0 });
    },
    gripHalf: () => plant.gripHalf(),
  },
});

// PC: YOLOv8 (sahte), hat durum makinesi, kol denetimi
const vision = new YoloMock({ sim, camera: { snapshot: () => products.snapshot() } });
line = new LineController({ sim, bus, vision });
const armCtrl = new ArmController({ sim, bus });
sim.addSystem((dt) => fwLine.step(dt));
sim.addSystem((dt) => fwArm.step(dt));

// Webcam görüntüsü: kafa konumundan istasyona bakan ikinci kamera (sağ alt pencere)
const wv = WEBCAM.view;
const inspectCam = new THREE.PerspectiveCamera(wv.fov, wv.size[0] / wv.size[1], wv.near, 300);
{
  const p = new THREE.Vector3(...WEBCAM.headPos), target = new THREE.Vector3(...WEBCAM.lookAt);
  inspectCam.position.copy(p).add(target.clone().sub(p).normalize().multiplyScalar(wv.forward));
  inspectCam.lookAt(target);
}

// Kamera noktasındaki ürünün 8 köşesini webcam kamerasına izdüşür, sınırlayıcı kutuyu al (normalize 0..1)
function productBox() {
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
}

let simSpeed = TIMING.simSpeed;
const dash = createDashboard({
  bus, line, sim, armCtrl, fwArm, products,
  getBox: productBox,
  onStartStop: () => (line.state === STATES.DURDU ? line.start() : line.stop()),
  onSpeed: (s) => { simSpeed = s; },
});

// ---- Ana döngü: sabit adımlı simülasyon
const rollerR = CONVEYOR.roller.outerRadius;

// count adım ilerlet, görselleri senkronla (render hariç)
function runSteps(count) {
  for (let i = 0; i < count; i++) {
    sim.step(TIMING.fixedStep);
    plant.step();
    physics.step(TIMING.fixedStep);
    products.update();
  }
  // Bant dokusu ve makaralar bant hızıyla döner
  const travel = beltNow * count * TIMING.fixedStep;
  parts.conveyor.beltTexture.offset.x -= travel / CONVEYOR.textureTileCm;
  parts.conveyor.rollers.forEach((r) => { r.rotation.z -= travel / rollerR; });
  parts.sensors.irLed.userData.set(fwLine.irState);
  parts.sensors.pocketLed.userData.set(fwLine.pocketState);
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
    scene, camera, controls, parts, THREE, sim, bus, physics, line, fwLine, fwArm, plant, armCtrl, products, ARM,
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
