import * as THREE from 'three';
import { CONVEYOR, EPS, IR, WEBCAM as W } from '../config.js';
import { createLedMaterial } from './materials.js';
import { addMesh, cylinder, pcb, range, rbox, screw, wire } from './parts.js';

// IR ışık kapısı (iki direk, üst köprü, verici/alıcı modül) ve USB webcam
export function createSensors(scene, M) {
  const x0 = IR.x[0], x1 = IR.x[1], cx = (x0 + x1) / 2;

  // Direkler + köprü
  IR.posts.forEach((z) => range(scene, { x: IR.x, z, y: [CONVEYOR.rails.y[1], IR.postTop] }, M.plasticBlack, 0.1));
  range(scene, { x: IR.x, z: IR.bridge.z, y: IR.bridge.y }, M.plasticBlack, 0.1);

  // Verici / alıcı modül (iç yüzde): PCB + lens
  const [mw, mh, md] = IR.module.size;
  [{ z: IR.posts[0][1], s: 1 }, { z: IR.posts[1][0], s: -1 }].forEach(({ z, s }, i) => {
    const g = new THREE.Group();
    g.position.set(cx, IR.beamY, z + s * (md / 2 + EPS));
    pcb(g, M, [mw, mh], [0, 0, 0], M.pcbGreen, 0.1).rotation.x = -s * Math.PI / 2;
    const lens = cylinder(g, 'z', 0.28, 0.35, i === 0 ? M.glass : M.plasticBlack, [0, 0, s * 0.2], 16);
    lens.castShadow = false;
    scene.add(g);
  });

  // Üst LED: IR'ın ışık/algı durumunu gösterir
  const led = IR.led;
  const ledMat = createLedMaterial(0xff2a2a, 0x5a1010);
  const ledMesh = cylinder(scene, 'y', led.radius, led.height, ledMat, [led.x, led.y0 + led.height / 2, led.z], 16);
  ledMesh.castShadow = false;
  cylinder(scene, 'y', led.radius * 1.2, 0.1, M.darkSteel, [led.x, led.y0 + 0.05, led.z], 16);
  screw(scene, M, [cx, IR.bridge.y[1], IR.bridge.z[0] + 1], 'y', 0.2);
  screw(scene, M, [cx, IR.bridge.y[1], IR.bridge.z[1] - 1], 'y', 0.2);
  wire(scene, [[cx, IR.beamY - 0.8, IR.posts[0][0] - 0.1], [cx, IR.beamY - 2, IR.posts[0][0] - 1.2], [cx - 2, 0.5, IR.posts[0][0] - 1.8]],
    0.08, M.wireBlack, { segments: 10 });

  // --- Webcam: kelepçe, eğik gooseneck, kafa
  const cam = new THREE.Group();
  scene.add(cam);
  const base = W.base;
  rbox(cam, [2.2, 0.4, 1.8], M.plasticBlack, [base.x, base.y + 0.2, base.z], 0.1);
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
  const camLed = createLedMaterial(0x39ff6a, 0x0f3d17);
  cylinder(head, 'z', 0.09, 0.05, camLed, [0.55, 0.65, W.headSize[2] / 2 + 0.01], 8).castShadow = false;
  cam.add(head);
  addMesh(head, new THREE.SphereGeometry(0.45, 14, 10), M.plasticBlack, [0, -W.headSize[1] / 2 - 0.1, -0.3]);   // eklem küresi

  // USB kablosu
  wire(cam, [[W.headPos[0], W.headPos[1] - 0.6, W.headPos[2] - 0.6], [W.headPos[0] + 0.5, 5.5, W.headPos[2] - 1.2],
    [base.x + 1, 1, base.z - 3.5]], 0.12, M.wireBlack, { segments: 18 });

  return { irLed: ledMat, camLed, cameraHead: head };
}
