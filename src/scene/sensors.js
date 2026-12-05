import * as THREE from 'three';
import { CONVEYOR, IR, POCKET, WEBCAM as W } from '../config.js';
import { createLedMaterial } from './materials.js';
import { addMesh, cylinder, range, rbox, screw, wire } from './parts.js';

// İstasyon IR'ı (IR20 yansımalı, konsoldan aşağı bakar), cep IR'ı ve USB webcam
export function createSensors(scene, M) {
  // Konsol: direk + iki kol
  range(scene, IR.post, M.aluminum, 0.06);
  range(scene, IR.armZ, M.aluminum, 0.06);
  range(scene, IR.armX, M.aluminum, 0.06);
  screw(scene, M, [(IR.armX.x[0] + IR.armX.x[1]) / 2, IR.armX.y[1], CONVEYOR.lineZ], 'y', 0.2);

  // IR20 modülü: PCB (aşağı bakar), verici/alıcı, durum LED'i (üstte)
  const [mw, mh, md] = IR.module.size, my = IR.armX.y[0];
  const mod = new THREE.Group();
  mod.position.set(IR.x, my, CONVEYOR.lineZ);
  rbox(mod, [mw, mh, md], M.pcbBlue, [0, -mh / 2, 0], 0.05);
  [-0.35, 0.35].forEach((dz, i) => cylinder(mod, 'y', 0.22, 0.35, i ? M.plasticBlack : M.glass, [0, -mh - 0.15, dz], 12));
  scene.add(mod);
  const irLed = createLedMaterial(0xff2a2a, 0x5a1010);
  cylinder(scene, 'y', 0.25, 0.2, irLed, [IR.x - 0.4, IR.armX.y[1] + 0.1, CONVEYOR.lineZ + 0.6], 12, { cast: false });
  wire(scene, [[IR.post.x[0], IR.post.y[1] - 1, IR.post.z[0]], [IR.post.x[0] - 0.4, 4, IR.post.z[0] - 0.3], [IR.post.x[0], 0.4, IR.post.z[0] - 0.5]],
    0.08, M.wireBlack, { segments: 12 });

  // Cep IR'ı: cebin +x yanında, ürüne bakar
  const ps = POCKET.sensor, pcz = POCKET.center[1];
  const pocketLed = createLedMaterial(0x39ff6a, 0x0f3d17);
  const pg = new THREE.Group();
  pg.position.set(ps.x, POCKET.platform.y[1], pcz);
  rbox(pg, ps.size, M.pcbBlue, [0, ps.size[1] / 2, 0], 0.05);
  cylinder(pg, 'x', 0.22, 0.3, M.glass, [-ps.size[0] / 2 - 0.1, ps.size[1] * 0.6, -0.35], 12);
  cylinder(pg, 'x', 0.22, 0.3, M.plasticBlack, [-ps.size[0] / 2 - 0.1, ps.size[1] * 0.6, 0.35], 12);
  cylinder(pg, 'y', 0.15, 0.1, pocketLed, [0.2, ps.size[1] + 0.05, 0.5], 8, { cast: false });
  scene.add(pg);

  // --- Webcam: kelepçe, eğik gooseneck, kafa
  const cam = new THREE.Group();
  scene.add(cam);
  const base = W.base;
  rbox(cam, [2.2, 0.4, 1.8], M.plasticBlack, [base.x, base.y + 0.2, base.z], 0.1);
  range(cam, { x: [base.x - 0.4, base.x + 0.4], z: [base.z - 0.4, base.z + 0.4], y: [0, base.y] }, M.darkSteel, 0.05);
  const p0 = new THREE.Vector3(base.x, base.y + 0.4, base.z);
  const p1 = new THREE.Vector3(...W.poleTop);
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const pole = cylinder(cam, 'y', W.poleRadius, dir.length(), M.darkSteel, [0, 0, 0], 14);
  pole.position.copy(p0).add(p1).multiplyScalar(0.5);
  pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

  const head = new THREE.Group();
  head.position.set(...W.headPos);
  head.lookAt(new THREE.Vector3(...W.lookAt));       // +z yönü hedefe bakar
  rbox(head, W.headSize, M.plasticBlack, [0, 0, 0], 0.35);
  cylinder(head, 'z', W.lensRadius * 1.25, 0.2, M.darkSteel, [0, 0, W.headSize[2] / 2], 20);
  cylinder(head, 'z', W.lensRadius, 0.25, M.glass, [0, 0, W.headSize[2] / 2 + 0.08], 20);
  addMesh(head, new THREE.SphereGeometry(0.45, 14, 10), M.plasticBlack, [0, -W.headSize[1] / 2 - 0.1, -0.3]);   // eklem küresi
  cam.add(head);
  wire(cam, [[W.headPos[0], W.headPos[1] - 0.6, W.headPos[2] - 0.6], [W.headPos[0] + 0.8, 5.5, W.headPos[2] - 0.4],
    [base.x + 1.2, 0.4, base.z - 0.8]], 0.12, M.wireBlack, { segments: 18 });

  return { irLed, pocketLed };
}
