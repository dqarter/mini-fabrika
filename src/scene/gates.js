import * as THREE from 'three';
import { BELT, EPS, GATES as G } from '../config.js';
import { chuteTransform } from '../core/geometry.js';
import { beltTexture, labelTexture } from './materials.js';
import { addMesh, cylinder, plane, range, rbox, screw, servo } from './parts.js';

const mid = (r) => (r[0] + r[1]) / 2;

// Kutu: zemin ve seçili duvarlar. open: açık bırakılacak kenar ('-x' | '-z')
function bin(scene, M, spec, mat, open) {
  const w = spec.wall;
  const [x0, x1] = spec.x, [z0, z1] = spec.z, [y0, y1] = spec.y;
  range(scene, { x: spec.x, z: spec.z, y: [y0, y0 + (spec.floorY ?? w)] }, mat, 0.05);
  range(scene, { x: [x1 - w, x1], z: spec.z, y: spec.y }, mat, 0.05);
  if (!open.includes('-x')) range(scene, { x: [x0, x0 + w], z: spec.z, y: spec.y }, mat, 0.05);
  if (!open.includes('-z')) range(scene, { x: spec.x, z: [z0, z0 + w], y: spec.y }, mat, 0.05);
  if (!open.includes('+z')) range(scene, { x: spec.x, z: [z1 - w, z1], y: spec.y }, mat, 0.05);
  else if (spec.lip) range(scene, { x: spec.x, z: [z1 - w, z1], y: [y0, (spec.floorY ?? 0) + spec.lip] }, mat, 0.04);   // alçak dudak
}

// Eğimli rampa plakası (fizikle aynı geometri)
function chuteMesh(scene, M, spec, axis) {
  const { pos, quat, size } = chuteTransform(spec, axis);
  const m = addMesh(scene, new THREE.BoxGeometry(...size), M.steel, [pos.x, pos.y, pos.z]);
  m.quaternion.set(quat.x, quat.y, quat.z, quat.w);
  return m;
}

// Kremayer-pinyon: servo pinyona bağlanır, kremayer kapıyla birlikte kayar.
// axisPos: pinyon merkezi; servo +x tarafında, milin ucu -x'e bakar.
function pinion(scene, M, [px, py, pz], servoGap = 2.9) {   // yalnızca hatalı küreği için
  const g = new THREE.Group();
  g.position.set(px, py, pz);
  cylinder(g, 'x', 0.9, 0.7, M.steel, [0, 0, 0], 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    rbox(g, [0.7, 0.35, 0.3], M.steel, [0, Math.cos(a) * 1.0, Math.sin(a) * 1.0], 0.03).rotation.x = -a;
  }
  scene.add(g);
  const sv = servo(scene, M, { pos: [px + servoGap + 0.3, py - 0.6, pz] });
  sv.group.rotation.z = Math.PI / 2;
  cylinder(scene, 'x', 0.25, servoGap - 0.3 + 0.3, M.steel, [px + (servoGap + 0.3) / 2, py, pz], 10);
  return { gear: g, horn: sv.horn };
}

// Ayırma bölümü: OK çıkış rampası ve kutusu, hatalı rampası ve kutusu, iki kapı mekanizması
export function createGates(scene, M) {
  // --- OK tarafı: çıkış bandı (ana bandın devamı), kılavuzlar, tampon çubuğu, arka duvar
  const oc = G.outConveyor, ob = G.okBox;
  range(scene, { x: [oc.x[0], ob.x[1]], z: ob.z, y: [0, oc.topY - 0.2] }, M.binGreen, 0.05);              // yeşil gövde
  range(scene, { x: oc.x, z: oc.z, y: [oc.topY - 0.2, oc.topY] }, M.rubber, 0);                            // bant gövdesi
  const outTex = beltTexture(36, oc.z[1] - oc.z[0]);
  outTex.repeat.set((oc.x[1] - oc.x[0]) / 36, 1);
  const outBelt = new THREE.Mesh(new THREE.PlaneGeometry(oc.x[1] - oc.x[0], oc.z[1] - oc.z[0]),
    new THREE.MeshStandardMaterial({ map: outTex, roughness: 0.92 }));
  outBelt.rotation.x = -Math.PI / 2;
  outBelt.position.set(mid(oc.x), oc.topY + EPS, mid(oc.z));
  outBelt.receiveShadow = true;
  scene.add(outBelt);
  range(scene, { x: oc.x, z: [oc.z[0] - oc.guideThickness, oc.z[0]], y: [oc.topY, oc.topY + BELT.guide.height] }, M.aluminum, 0.04);   // -z kılavuz
  range(scene, { x: oc.x, z: [oc.z[1], oc.z[1] + oc.guideThickness], y: [oc.topY, oc.topY + oc.lowGuide] }, M.aluminum, 0.04);          // +z alçak kılavuz
  range(scene, { x: ob.catch.x, z: oc.z, y: ob.catch.y }, M.aluminum, 0.04);                                                           // tampon çubuğu
  range(scene, { x: ob.endWall.x, z: ob.z, y: ob.endWall.y }, M.binGreen, 0.05);                                                       // arka duvar
  plane(scene, labelTexture(ob.label, { bg: '#1b5e20', fg: '#fff', w: 160, h: 64, font: 'bold 34px Arial' }),
    [3.2, 1.3], [ob.x[1] + EPS, 3.2, mid(ob.z)], [0, Math.PI / 2, 0]);

  // --- Hatalı tarafı
  chuteMesh(scene, M, G.badChute, 'z');
  bin(scene, M, G.badBox, M.binRed, ['-z']);
  plane(scene, labelTexture(G.badBox.label, { bg: '#8e1b1b', fg: '#fff', w: 160, h: 64, font: 'bold 30px Arial' }),
    [3.6, 1.3], [mid(G.badBox.x), 1.8, G.badBox.z[1] + EPS], [0, 0, 0]);

  // --- OK kapısı (yeşil): menteşe etrafında dönen kanat; servo menteşenin üstünde
  const gk = G.ok;
  const okGroup = new THREE.Group();                       // menteşe noktasında; y ekseninde döner
  okGroup.position.set(gk.hinge[0], 0, gk.hinge[1]);
  scene.add(okGroup);
  rbox(okGroup, [gk.thickness, gk.y[1] - gk.y[0], gk.length], M[gk.color], [0, mid(gk.y), gk.length / 2], 0.08);
  cylinder(okGroup, 'y', 0.45, gk.y[1] - gk.y[0] + 0.4, M.steel, [0, mid(gk.y), 0], 14);                 // menteşe pimi
  // servo menteşe milinin üstünde: gövde kanadın üstünde, boynuz kanada bağlı
  const mnt = gk.mount;
  range(scene, { x: mnt.x, z: mnt.z, y: [gk.y[1] + 0.2, mnt.y[0]] }, M.aluminum, 0.04);                    // dikme/kaide
  const okServo = servo(scene, M, { pos: [gk.hinge[0] - 0.6, mnt.y[0], gk.hinge[1]] });
  rbox(okGroup, [0.5, 0.4, 2.2], M.aluminum, [0, gk.y[1] + 0.2, 1.1], 0.05);                                // kanada bağlı kol
  screw(scene, M, [mid(mnt.x), mnt.y[0], mnt.z[0] + 0.3], 'y', 0.2);

  // --- Hatalı küreği (kırmızı): bant yanındaki boşluktan z yönünde iter
  const gb = G.bad;
  const badGroup = new THREE.Group();
  badGroup.position.set(mid(gb.x), mid(gb.y), mid(gb.restZ));
  scene.add(badGroup);
  const bw = gb.restZ[1] - gb.restZ[0];
  rbox(badGroup, [gb.x[1] - gb.x[0], gb.y[1] - gb.y[0], bw], M[gb.color], [0, 0, 0], 0.08);
  const badRackY = 6.2 - mid(gb.y);
  [-1.2, 1.2].forEach((dx) => rbox(badGroup, [0.4, badRackY - (gb.y[1] - mid(gb.y)), 0.4], M.aluminum, [dx, (badRackY + (gb.y[1] - mid(gb.y))) / 2, 0], 0.03));
  const rackLen = 7.5;
  rbox(badGroup, [0.8, 0.5, rackLen], M.aluminum, [0, badRackY, -bw / 2 - 0.5 + rackLen / 2 - 0.0], 0.04);
  for (let i = 0; i < 15; i++) rbox(badGroup, [0.7, 0.25, 0.25], M.steel, [0, badRackY + 0.35, -bw / 2 - 0.5 + 0.35 + i * 0.5], 0.02);
  const badPinion = pinion(scene, M, [mid(gb.x), 6.2 + 0.25 + 0.8, -14.2]);
  range(scene, G.badMount.column, M.aluminum, 0.04);                                                  // servo dikmesi
  screw(scene, M, [13.0, 7.8, -14.5], 'y', 0.2);

  const badStroke = gb.stroke;
  const rotBad = badStroke / 0.9;                            // pinyon yarıçapı ~0.9: kayma / r = dönme (rad)
  return {
    okGroup, badGroup, outBeltTexture: outTex,
    // frac 0..1
    setGates(okFrac, badFrac) {
      const a = okFrac * gk.openRad;
      okGroup.rotation.y = a; okServo.horn.rotation.y = a;
      badGroup.position.z = mid(gb.restZ) + badFrac * badStroke;
      badPinion.gear.rotation.x = badFrac * rotBad; badPinion.horn.rotation.y = badFrac * rotBad;
    },
  };
}
