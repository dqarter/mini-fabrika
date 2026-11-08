import * as THREE from 'three';
import { ARM_A, ARM_B, CONVEYOR, DEMO_PRODUCTS, GATES, STORAGE } from './config.js';
import { createWorld } from './scene/world.js';
import { createFeed } from './scene/feed.js';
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

const { scene, camera, renderer, controls, M } = createWorld(document.body);

const parts = {
  feed: createFeed(scene, M),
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

// Aşama 1: statik örnek ürünler (sonraki aşamalarda akıştan gelecek)
function addProduct(x, y, z, opts) {
  const p = createProduct(M, opts);
  p.position.set(x, y, z);
  scene.add(p);
  return p;
}
DEMO_PRODUCTS.belt.forEach(({ x }) => addProduct(x, CONVEYOR.productY, CONVEYOR.lineZ));
DEMO_PRODUCTS.rack.forEach(({ cell }) => {
  const c = parts.racks.cells[cell];
  addProduct(c.x, c.y, c.z);
});
DEMO_PRODUCTS.badBin.forEach(({ x, z, rotY }) => {
  const b = GATES.badBox;
  const p = addProduct(x, b.y[0] + b.wall + STORAGE.productOffsetY, z, { defective: true });
  p.rotation.y = rotY;
});

// Geliştirme sırasında konsoldan erişim
if (import.meta.env.DEV) window.__sim = { scene, camera, controls, parts, THREE };

(function loop() {
  requestAnimationFrame(loop);
  controls.update();
  renderer.render(scene, camera);
})();
