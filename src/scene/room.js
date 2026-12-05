import * as THREE from 'three';
import { EPS, ROOM as R } from '../config.js';
import { createLedMaterial, createScreen, labelTexture } from './materials.js';
import { addMesh, cylinder, pcb, plane, range, rbox, screw, wire } from './parts.js';

// Kontrol odası: akrilik kapaklı kutu. İçte iki ESP32, L298N, INA219, MPU6050, DHT22; kapakta fan, OLED, buzzer, LED;
// batı duvarında reed anahtarlı kapı. Şimdilik statik (oda sensörleri sonraki aşamada canlanacak).
export function createRoom(scene, M) {
  const b = R.box, w = b.wall, d = R.door;
  // Gövde: zemin + duvarlar (batı duvarında kapı boşluğu)
  range(scene, { x: b.x, z: b.z, y: [b.y[0], b.y[0] + w] }, M.roomPurple, 0.05);
  range(scene, { x: b.x, z: [b.z[0], b.z[0] + w], y: b.y }, M.roomPurple, 0.05);
  range(scene, { x: b.x, z: [b.z[1] - w, b.z[1]], y: b.y }, M.roomPurple, 0.05);
  range(scene, { x: [b.x[1] - w, b.x[1]], z: b.z, y: b.y }, M.roomPurple, 0.05);
  const wx = [b.x[0], b.x[0] + w];
  range(scene, { x: wx, z: [b.z[0] + w, d.z[0]], y: b.y }, M.roomPurple, 0.03);
  range(scene, { x: wx, z: [d.z[1], b.z[1] - w], y: b.y }, M.roomPurple, 0.03);
  range(scene, { x: wx, z: d.z, y: [d.y[1], b.y[1]] }, M.roomPurple, 0.03);
  range(scene, { x: wx, z: d.z, y: [b.y[0] + w, d.y[0]] }, M.roomPurple, 0.03);

  // Akrilik kapak (şeffaf) + köşe vidaları
  const lx = [b.x[0] + R.lid.inset, b.x[1] - R.lid.inset], lz = [b.z[0] + R.lid.inset, b.z[1] - R.lid.inset];
  range(scene, { x: lx, z: lz, y: R.lid.y }, M.acrylic, 0.05, { cast: false });
  [[lx[0] + 0.6, lz[0] + 0.6], [lx[1] - 0.6, lz[0] + 0.6], [lx[0] + 0.6, lz[1] - 0.6], [lx[1] - 0.6, lz[1] - 0.6]]
    .forEach(([x, z]) => screw(scene, M, [x, R.lid.y[1], z], 'y', R.screwRadius));

  // İç tabandaki kartlar (etiketli)
  const floorY = b.y[0] + w;
  R.boards.forEach((c) => {
    pcb(scene, M, c.size, [c.x, floorY, c.z], M[c.mat]);
    plane(scene, labelTexture(c.label, { bg: '#0d0f12', fg: '#e8e8e8', w: 192, font: 'bold 26px Arial' }),
      [Math.min(c.size[0] - 0.4, 3.2), Math.min(c.size[0] - 0.4, 3.2) * 0.25], [c.x, floorY + 0.17, c.z], [-Math.PI / 2, 0, 0]);
  });
  // DHT22 (beyaz kasa)
  const dh = R.dht;
  rbox(scene, dh.size, M.plasticWhite, [dh.x, floorY + dh.size[1] / 2, dh.z], 0.12);
  wire(scene, [[R.boards[1].x + 2.6, floorY + 0.3, R.boards[1].z], [dh.x - 1, floorY + 0.5, dh.z - 3], [dh.x, floorY + 0.4, dh.z - 0.6]],
    0.07, M.wireYellow, { segments: 12 });

  // Kapı: menteşeli panel + reed (mıknatıs ve cam tüp)
  const door = new THREE.Group();
  door.position.set(b.x[0] + w / 2, d.y[0], d.z[0]);
  rbox(door, [d.thickness, d.y[1] - d.y[0], d.z[1] - d.z[0]], M.roomDark, [0, (d.y[1] - d.y[0]) / 2, (d.z[1] - d.z[0]) / 2], 0.06);
  rbox(door, [0.25, 0.5, 0.6], M.darkSteel, [0.3, (d.y[1] - d.y[0]) * 0.5, (d.z[1] - d.z[0]) - 0.6], 0.03);   // mıknatıs
  scene.add(door);
  cylinder(scene, 'y', 0.12, R.reed.size[1], M.glass, [b.x[0] + w + 0.5, (d.y[0] + d.y[1]) / 2, d.z[1] + 0.6], 8);

  // Kapakta: fan (60 mm), OLED, buzzer, LED
  const top = R.lid.y[1];
  const f = R.fan, fg = new THREE.Group();
  fg.position.set(f.x, top, f.z);
  const half = f.frame / 2;
  const ring = new THREE.Shape();
  ring.moveTo(-half, -half); ring.lineTo(half, -half); ring.lineTo(half, half); ring.lineTo(-half, half); ring.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, f.radius, 0, Math.PI * 2, true); ring.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(ring, { depth: f.frameHeight, bevelEnabled: false, curveSegments: 28 });
  frameGeo.rotateX(-Math.PI / 2);
  addMesh(fg, frameGeo, M.plasticBlack);
  const rotor = new THREE.Group();
  rotor.position.y = f.frameHeight / 2;
  cylinder(rotor, 'y', f.hubRadius, f.frameHeight * 0.8, M.plasticBlack, [0, 0, 0], 20);
  for (let i = 0; i < f.blades; i++) {
    const a = (i / f.blades) * Math.PI * 2, rr = (f.hubRadius + f.radius) / 2;
    const blade = rbox(rotor, [f.radius - f.hubRadius + 0.1, f.bladeThickness, 1.4], M.plasticBlack, [Math.cos(a) * rr, 0, -Math.sin(a) * rr], 0.03);
    blade.rotation.y = a;
    blade.rotation.x = 0.5;
  }
  fg.add(rotor);
  scene.add(fg);

  const o = R.oled, ox = (o.x[0] + o.x[1]) / 2, oz = (o.z[0] + o.z[1]) / 2;
  range(scene, o, M.plasticBlack, 0.2);
  const screen = createScreen();
  plane(scene, screen.texture, o.screen, [ox, o.y[1] + EPS, oz], [-Math.PI / 2, 0, 0],
    { emissive: 0xffffff, emissiveMap: screen.texture, emissiveIntensity: 1.2, roughness: 0.3 });

  const bz = R.buzzer;
  cylinder(scene, 'y', bz.radius, bz.height, M.plasticBlack, [bz.x, top + bz.height / 2, bz.z], 28);
  cylinder(scene, 'y', 0.3, 0.06, M.glass, [bz.x, top + bz.height + 0.01, bz.z], 10, { cast: false });
  const ledMat = createLedMaterial(0xffb300, 0x6b4a00);
  cylinder(scene, 'y', R.led.radius * 1.3, 0.3, M.plasticBlack, [R.led.x, top + 0.15, R.led.z], 16);
  addMesh(scene, new THREE.SphereGeometry(R.led.radius, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), ledMat, [R.led.x, top + 0.3, R.led.z], { cast: false });

  return { fanRotor: rotor, door, screen, alarmLed: ledMat };
}
