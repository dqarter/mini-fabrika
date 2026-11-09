import * as THREE from 'three';
import { ARM_A, ARM_B, CONVEYOR, DEMO_PRODUCTS, GATES, PUSHER, STORAGE, TIMING } from './config.js';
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
DEMO_PRODUCTS.rack.forEach(({ cell }) => { const c = parts.racks.cells[cell]; addStatic(c.x, c.y, c.z); });
DEMO_PRODUCTS.badBin.forEach(({ x, z, rotY }) => {
  const b = GATES.badBox;
  addStatic(x, b.y[0] + b.wall + STORAGE.productOffsetY, z, { defective: true }).rotation.y = rotY;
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
};
physics.setPaddleX(parts.pusher.paddleX(PUSHER.restAngleDeg), true);
const firmware = new Esp32Line({ sim, bus, hw });
const line = new LineController({ sim, bus });
sim.addSystem((dt) => firmware.step(dt));

// IR ışığı: ışın kesikken LED yanar (görsel)
const irLedMat = parts.sensors.irLed;

let simSpeed = TIMING.simSpeed;
const dash = createDashboard({
  bus, line, sim,
  onStartStop: () => (line.state === STATES.DURDU ? line.start() : line.stop()),
  onSpeed: (s) => { simSpeed = s; },
});

if (import.meta.env.DEV) window.__sim = { scene, camera, controls, parts, THREE, sim, bus, physics, line, firmware, products, setSpeed: (s) => { simSpeed = s; } };

// ---- Ana döngü: sabit adımlı simülasyon
const rollerR = CONVEYOR.roller.outerRadius;
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min((now - last) / 1000, 0.1) * simSpeed;
  last = now;
  let n = 0, simDt = 0;
  while (acc >= TIMING.fixedStep && n < TIMING.maxStepsPerFrame * Math.max(1, simSpeed)) {
    sim.step(TIMING.fixedStep);
    physics.step(TIMING.fixedStep);
    acc -= TIMING.fixedStep; simDt += TIMING.fixedStep; n++;
  }
  if (n >= TIMING.maxStepsPerFrame * Math.max(1, simSpeed)) acc = 0;

  products.update(simDt);
  // Bant dokusu ve makaralar bant hızıyla döner
  const travel = beltNow * simDt;
  parts.conveyor.beltTexture.offset.x -= travel / 36;
  parts.conveyor.rollers.forEach((r) => { r.rotation.z -= travel / rollerR; });
  irLedMat.userData.set(firmware.irState);
  dash.update();
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
