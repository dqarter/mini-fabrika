import * as THREE from 'three';
import {
  ARM_A, ARM_B, COLORS, CONVEYOR, DEMO_PRODUCTS, PRODUCT, STORAGE,
} from './config.js';
import { createWorld } from './scene/world.js';
import { createConveyor } from './scene/conveyor.js';
import { createPress } from './scene/press.js';
import { createGates } from './scene/gates.js';
import { createArm, createBuffer } from './scene/arms.js';
import { createRacks } from './scene/racks.js';
import { createServerRoom } from './scene/serverRoom.js';
import { createEnergyFire } from './scene/energyFire.js';
import { mat } from './scene/util.js';

const { scene, camera, renderer, controls } = createWorld(document.body);

createConveyor(scene);
createPress(scene);
createGates(scene);
createBuffer(scene);
createArm(scene, ARM_A);
createArm(scene, ARM_B);
createRacks(scene);
createServerRoom(scene);
createEnergyFire(scene);

// Aşama 1: statik örnek ürünler (sonraki aşamalarda akıştan gelecek)
function addProduct(x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...PRODUCT.size), mat(COLORS.product));
  m.position.set(x, y, z);
  m.castShadow = true;
  scene.add(m);
}
DEMO_PRODUCTS.belt.forEach((x) => addProduct(x, CONVEYOR.productY, CONVEYOR.lineZ));
DEMO_PRODUCTS.rack.forEach(([x, z, y]) => addProduct(x, y + STORAGE.productOffsetY, z));

// Geliştirme sırasında konsoldan kamera/sahne erişimi
if (import.meta.env.DEV) window.__sim = { scene, camera, controls };

(function loop() {
  requestAnimationFrame(loop);
  controls.update();
  renderer.render(scene, camera);
})();
