import * as THREE from 'three';
import { EPS, SERVER as S } from '../config.js';
import { createLedMaterial, labelTexture } from './materials.js';
import { addMesh, cylinder, pcb, plane, range, rbox, screw, wire } from './parts.js';

// Kontrol + server kutusu: içi görünen akrilik kapak, mini PC, DHT22, kapı reed, dönen fan
export function createServerRoom(scene, M) {
  const b = S.box, w = b.wall;
  // Gövde: zemin + 4 duvar (batı duvarında kapı boşluğu)
  range(scene, { x: b.x, z: b.z, y: [b.y[0], b.y[0] + w] }, M.serverPurple, 0.05);
  range(scene, { x: b.x, z: [b.z[0], b.z[0] + w], y: b.y }, M.serverPurple, 0.05);
  range(scene, { x: b.x, z: [b.z[1] - w, b.z[1]], y: b.y }, M.serverPurple, 0.05);
  range(scene, { x: [b.x[1] - w, b.x[1]], z: b.z, y: b.y }, M.serverPurple, 0.05);
  const d = S.door;
  const wx = [b.x[0], b.x[0] + w];
  range(scene, { x: wx, z: [b.z[0] + w, d.z[0]], y: b.y }, M.serverPurple, 0.03);
  range(scene, { x: wx, z: [d.z[1], b.z[1] - w], y: b.y }, M.serverPurple, 0.03);
  range(scene, { x: wx, z: d.z, y: [d.y[1], b.y[1]] }, M.serverPurple, 0.03);
  range(scene, { x: wx, z: d.z, y: [b.y[0] + w, d.y[0]] }, M.serverPurple, 0.03);

  // Akrilik kapak (şeffaf) + çerçeve
  const lx = [b.x[0] + S.lid.inset - 0.6, b.x[1] - S.lid.inset + 0.6];
  const lz = [b.z[0] + S.lid.inset - 0.6, b.z[1] - S.lid.inset + 0.6];
  range(scene, { x: lx, z: lz, y: S.lid.y }, M.acrylic, 0.05, { cast: false });
  [[lx[0], lz[0]], [lx[1], lz[0]], [lx[0], lz[1]], [lx[1], lz[1]]].forEach(([x, z]) =>
    screw(scene, M, [x + (x === lx[0] ? 0.5 : -0.5), S.lid.y[1], z + (z === lz[0] ? 0.5 : -0.5)], 'y', S.screws.radius));

  // Mini PC (kasası, ön panel, portlar, LED)
  const p = S.pc;
  const px = (p.x[0] + p.x[1]) / 2, pz = (p.z[0] + p.z[1]) / 2;
  range(scene, p, M.plasticBlack, 0.25);
  const frontZ = p.z[0];
  plane(scene, labelTexture('MINI PC', { bg: '#1a1b1f', fg: '#9aa0a6', w: 160, h: 48, font: 'bold 26px Arial' }),
    [3, 0.9], [px, p.y[1] - 0.8, frontZ - EPS], [0, Math.PI, 0]);
  [-1, 0.2].forEach((dx) => rbox(scene, [0.9, 0.35, 0.1], M.relayBlue, [px + dx, p.y[0] + 0.7, frontZ - 0.04], 0.03, { cast: false }));
  const pwr = createLedMaterial(0x39ff6a, 0x0f3d17); pwr.userData.set(true);
  cylinder(scene, 'z', 0.12, 0.08, pwr, [px + 2, p.y[0] + 0.7, frontZ - 0.05], 10, { cast: false });
  for (let i = 0; i < 5; i++)
    range(scene, { x: [p.x[0] + 0.6 + i * 1.0, p.x[0] + 0.85 + i * 1.0], z: [p.z[0] + 0.5, p.z[1] - 0.5], y: [p.y[1], p.y[1] + 0.03] }, M.darkSteel, 0, { cast: false });

  // DHT22 (beyaz kasa, ızgara)
  const dh = S.dht;
  rbox(scene, dh.size, M.plasticWhite, [dh.x, b.y[0] + w + dh.size[1] / 2, dh.z], 0.12);
  for (let i = 0; i < 5; i++)
    range(scene, { x: [dh.x - 0.55, dh.x + 0.55], z: [dh.z - dh.size[2] / 2 - 0.02, dh.z - dh.size[2] / 2], y: [b.y[0] + w + 0.4 + i * 0.35, b.y[0] + w + 0.55 + i * 0.35] }, M.plasticGrey, 0, { cast: false });
  wire(scene, [[dh.x, b.y[0] + w + 0.4, dh.z + 0.6], [dh.x - 2, b.y[0] + w + 0.2, dh.z + 2], [p.x[1] + 0.5, b.y[0] + w + 0.3, p.z[0] - 0.5]],
    0.08, M.wireYellow, { segments: 12 });

  // Kapı: menteşeli panel + reed (mıknatıs ve cam tüp)
  const door = new THREE.Group();
  door.position.set(d.x, d.y[0], d.z[0]);              // menteşe z = d.z[0]
  rbox(door, [d.thickness, d.y[1] - d.y[0], d.z[1] - d.z[0]], M.serverDark, [0, (d.y[1] - d.y[0]) / 2, (d.z[1] - d.z[0]) / 2], 0.06);
  rbox(door, [0.2, 0.4, 0.8], M.darkSteel, [d.thickness / 2 + 0.1, (d.y[1] - d.y[0]) * 0.5, (d.z[1] - d.z[0]) - 0.8], 0.04);   // kol
  rbox(door, [0.25, 0.5, 0.6], M.darkSteel, [0.3, (d.y[1] - d.y[0]) * 0.5, (d.z[1] - d.z[0]) - 0.6], 0.03);                 // mıknatıs
  scene.add(door);
  rbox(scene, S.reed.size, M.plasticWhite, [b.x[0] + w + 0.5, (d.y[0] + d.y[1]) / 2, d.z[1] + 0.6], 0.05);
  cylinder(scene, 'y', 0.12, 1.4, M.glass, [b.x[0] + w + 0.5, (d.y[0] + d.y[1]) / 2, d.z[1] + 0.6], 8);

  // Fan: 60 mm çerçeve (dört vida, yuvarlak boşluk), 7 kanatlı rotor, tel koruma
  const f = S.fan;
  const fanBase = S.lid.y[1];
  const fg = new THREE.Group();
  fg.position.set(f.x, fanBase, f.z);
  const half = f.frame / 2, hole = f.radius;
  // çerçeve = 4 parça (kare, ortası delik): ince şeritler
  const ring = new THREE.Shape();
  ring.moveTo(-half, -half); ring.lineTo(half, -half); ring.lineTo(half, half); ring.lineTo(-half, half); ring.closePath();
  const holePath = new THREE.Path(); holePath.absarc(0, 0, hole, 0, Math.PI * 2, true); ring.holes.push(holePath);
  const frameGeo = new THREE.ExtrudeGeometry(ring, { depth: f.frameHeight, bevelEnabled: false, curveSegments: 28 });
  frameGeo.rotateX(-Math.PI / 2);
  const frame = addMesh(fg, frameGeo, M.plasticBlack, [0, 0, 0]);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) =>
    screw(fg, M, [sx * (half - 0.5), f.frameHeight, sz * (half - 0.5)], 'y', 0.22));
  const rotor = new THREE.Group();
  rotor.position.set(0, f.frameHeight / 2, 0);
  cylinder(rotor, 'y', f.hubRadius, f.frameHeight * 0.8, M.plasticBlack, [0, 0, 0], 20);
  for (let i = 0; i < f.blades; i++) {
    const a = (i / f.blades) * Math.PI * 2;
    const blade = rbox(rotor, [hole - f.hubRadius + 0.1, f.bladeThickness, 1.4], M.plasticBlack,
      [Math.cos(a) * (f.hubRadius + (hole - f.hubRadius) / 2), 0, -Math.sin(a) * (f.hubRadius + (hole - f.hubRadius) / 2)], 0.03);
    blade.rotation.y = a;
    blade.rotation.x = 0.5;      // kanat eğimi
  }
  fg.add(rotor);
  for (let i = 1; i <= 3; i++) {                           // koruma telleri (halkalar)
    const tor = addMesh(fg, new THREE.TorusGeometry(hole * i / 3.2, 0.05, 6, 40), M.steel, [0, f.frameHeight + 0.02, 0], { cast: false });
    tor.rotation.x = Math.PI / 2;
  }
  scene.add(fg);
  wire(scene, [[f.x + half, fanBase + 0.3, f.z], [f.x + half + 1.5, S.lid.y[0] - 0.2, f.z + 1], [p.x[1], 4.2, p.z[0] + 1]], 0.07, M.wireRed, { segments: 10 });

  return { fanRotor: rotor, door, powerLed: pwr };
}
