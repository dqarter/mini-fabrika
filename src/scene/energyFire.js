import * as THREE from 'three';
import { ENERGY_FIRE as E, EPS } from '../config.js';
import { createLedMaterial, createScreen } from './materials.js';
import { addMesh, cylinder, pcb, plane, range, rbox, screw, wire } from './parts.js';

// Enerji + yangın bölümü: gövde, kapak, OLED, röle, INA219, alev/duman/titreşim sensörleri, alarm
export function createEnergyFire(scene, M) {
  // Gövde ve kapak
  range(scene, { x: E.body.x, z: E.body.z, y: E.body.y }, M.energyRed, E.body.radius);
  const lid = { x: [E.body.x[0] + E.lid.inset, E.body.x[1] - E.lid.inset],
                z: [E.body.z[0] + E.lid.inset, E.body.z[1] - E.lid.inset], y: E.lid.y };
  range(scene, lid, M.energyDark, 0.1);
  [[lid.x[0], lid.z[0]], [lid.x[1], lid.z[0]], [lid.x[0], lid.z[1]], [lid.x[1], lid.z[1]]].forEach(([x, z]) =>
    screw(scene, M, [x + (x === lid.x[0] ? 0.6 : -0.6), E.lid.y[1], z + (z === lid.z[0] ? 0.6 : -0.6)], 'y', E.screws.radius));
  // Ön yüz havalandırma yuvaları (+z yüzü)
  for (let i = 0; i < 6; i++)
    range(scene, { x: [E.body.x[0] + 2 + i * 1.8, E.body.x[0] + 3.4 + i * 1.8], z: [E.body.z[1], E.body.z[1] + 0.05],
      y: [1.5, 3.2] }, M.plasticBlack, 0, { cast: false });

  // --- OLED kutusu ve ekran
  const o = E.oled;
  const ox = (o.x[0] + o.x[1]) / 2, oz = (o.z[0] + o.z[1]) / 2, oy = (o.y[0] + o.y[1]) / 2;
  range(scene, o, M.plasticBlack, 0.2);
  const screen = createScreen();
  const scr = plane(scene, screen.texture, o.screen, [ox, oy + 0.1, o.z[1] + 0.06], [0, 0, 0],
    { emissive: 0xffffff, emissiveMap: screen.texture, emissiveIntensity: 1.2, roughness: 0.3 });
  addMesh(scene, new THREE.BoxGeometry(o.screen[0] + 0.3, o.screen[1] + 0.3, 0.04), M.glass,
    [ox, oy + 0.1, o.z[1] + 0.005], { cast: false });

  // --- Röle modülü: PCB, mavi röle, vidalı klemens, LED
  const r = E.relay;
  const rx = (r.x[0] + r.x[1]) / 2, rz = (r.z[0] + r.z[1]) / 2;
  pcb(scene, M, [r.x[1] - r.x[0], r.z[1] - r.z[0]], [rx, r.y[0], rz], M.pcbGreen);
  rbox(scene, [1.8, 1.7, 1.5], M.relayBlue, [rx - 0.2, r.y[0] + 0.16 + 0.85, rz], 0.1);
  rbox(scene, [0.9, 0.9, 0.8], M.binGreen, [rx + 1.0, r.y[0] + 0.16 + 0.45, rz - 0.9], 0.05);
  rbox(scene, [0.9, 0.9, 0.8], M.binGreen, [rx + 1.0, r.y[0] + 0.16 + 0.45, rz + 0.9], 0.05);
  cylinder(scene, 'y', 0.12, 0.1, createLedMaterial(0xff2a2a, 0x5a1010), [rx - 1.1, r.y[0] + 0.21, rz + 1.1], 8, { cast: false });

  // --- INA219 modülü: PCB, çip, şönt direnci, klemens
  const n = E.ina219;
  const nx = (n.x[0] + n.x[1]) / 2, nz = (n.z[0] + n.z[1]) / 2;
  pcb(scene, M, [n.x[1] - n.x[0], n.z[1] - n.z[0]], [nx, n.y[0], nz], M.pcbBlue);
  rbox(scene, [1.0, 0.25, 0.8], M.plasticBlack, [nx - 0.6, n.y[0] + 0.28, nz + 0.3], 0.03);
  rbox(scene, [1.1, 0.3, 0.6], M.darkSteel, [nx + 0.5, n.y[0] + 0.3, nz - 0.5], 0.03);
  rbox(scene, [1.6, 0.9, 0.9], M.binGreen, [nx, n.y[0] + 0.6, nz - 1.1], 0.05);

  // --- Alarm LED (kapakta, yanıp söner) ve buzzer
  const al = E.alarmLed;
  const ax = (al.x[0] + al.x[1]) / 2, az = (al.z[0] + al.z[1]) / 2;
  const alarmMat = createLedMaterial(0xffb300, 0x6b4a00);
  cylinder(scene, 'y', 0.6, 0.35, M.plasticBlack, [ax, al.y[0] + 0.18, az], 18);
  addMesh(scene, new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), alarmMat,
    [ax, al.y[0] + 0.35, az], { cast: false });
  cylinder(scene, 'y', 0.46, al.y[1] - al.y[0] - 0.8, alarmMat, [ax, al.y[0] + 0.35 + (al.y[1] - al.y[0] - 0.8) / 2, az], 18, { cast: false });
  const alarmLight = new THREE.PointLight(0xffb300, 0, 14, 2);
  alarmLight.position.set(ax, al.y[1] + 0.5, az);
  scene.add(alarmLight);

  const bz = E.buzzer;
  const buzzer = cylinder(scene, 'y', bz.radius, bz.height, M.plasticBlack, [bz.x, bz.y0 + bz.height / 2, bz.z], 28);
  cylinder(scene, 'y', bz.holeRadius, 0.06, M.glass, [bz.x, bz.y0 + bz.height + 0.01, bz.z], 10, { cast: false });
  cylinder(scene, 'y', bz.radius * 0.8, 0.05, M.darkSteel, [bz.x, bz.y0 + bz.height + 0.005, bz.z], 24, { cast: false });

  // --- Alev sensörü (IR flame), MQ-2, SW-420
  const fl = E.flame;
  pcb(scene, M, [fl.size[0], fl.size[2]], [fl.x, fl.y0, E.flame.z], M.pcbBlue);
  cylinder(scene, 'y', 0.35, 0.8, M.plasticBlack, [fl.x - 0.8, fl.y0 + 0.5, fl.z], 12);
  rbox(scene, [0.5, 0.5, 0.5], M.relayBlue, [fl.x + 0.9, fl.y0 + 0.45, fl.z - 0.2], 0.05);
  const mq = E.mq2;
  cylinder(scene, 'y', mq.radius + 0.2, 0.2, M.pcbBlack, [mq.x, mq.y0 + 0.1, mq.z], 20);
  cylinder(scene, 'y', mq.radius, mq.height, M.mqCan, [mq.x, mq.y0 + 0.2 + mq.height / 2, mq.z], 24);
  cylinder(scene, 'y', mq.radius * 0.85, 0.05, M.darkSteel, [mq.x, mq.y0 + 0.2 + mq.height + 0.01, mq.z], 18, { cast: false });
  const sw = E.sw420;
  pcb(scene, M, [sw.size[0], sw.size[2]], [sw.x, sw.y0, sw.z], M.pcbBlue);
  cylinder(scene, 'y', 0.3, 0.5, M.plasticBlack, [sw.x + 0.7, sw.y0 + 0.4, sw.z], 10);
  rbox(scene, [0.7, 0.5, 0.7], M.relayBlue, [sw.x - 0.8, sw.y0 + 0.4, sw.z], 0.05);

  // Kablolar (kapak üstünde modüller arası)
  wire(scene, [[rx + 1.4, r.y[0] + 0.5, rz], [rx + 2.6, r.y[0] + 0.4, rz - 0.4], [nx - 1.8, n.y[0] + 0.4, nz - 0.4]], 0.09, M.wireRed, { segments: 10 });
  wire(scene, [[rx + 1.4, r.y[0] + 0.4, rz + 0.6], [rx + 2.8, r.y[0] + 0.35, rz + 0.8], [nx - 1.8, n.y[0] + 0.35, nz + 0.6]], 0.09, M.wireBlack, { segments: 10 });
  wire(scene, [[ox, o.y[0] + 0.1, o.z[1] + 0.2], [ox + 1, 5.6, o.z[1] + 1.5], [nx, n.y[0] + 0.5, n.z[0] - 0.2]], 0.07, M.wireYellow, { segments: 12 });

  return { alarmMat, alarmLight, buzzer, screen };
}
