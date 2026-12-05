import * as THREE from 'three';
import { BELT, CONVEYOR as C, EPS } from '../config.js';
import { beltTexture } from './materials.js';
import { addMesh, cylinder, halfCylinderZ, range, rbox, screw, wire } from './parts.js';

const beltWidth = C.beltZ[1] - C.beltZ[0];

// Konveyör: alüminyum profil raylar, lastik bant, yataklı makaralar, redüktörlü motor
export function createConveyor(scene, M) {
  const [rx0, rx1] = C.x;
  const R = C.roller;
  const topX0 = R.xs[0], topX1 = R.xs[1];
  const topLen = topX1 - topX0;

  // --- Alüminyum raylar + T-yuvası çizgileri
  [{ z: C.rails.zA, outer: -1 }, { z: C.rails.zB, outer: 1 }].forEach(({ z, outer }) => {
    range(scene, { x: C.x, z, y: C.rails.y }, M.aluminum, 0.06);
    const zFace = outer < 0 ? z[0] : z[1];
    C.rails.slotYs.forEach((y) =>
      range(scene, { x: [rx0 + 0.4, rx1 - 0.4], z: outer < 0 ? [zFace - C.rails.slotDepth, zFace] : [zFace, zFace + C.rails.slotDepth],
        y: [y - C.rails.slotHeight / 2, y + C.rails.slotHeight / 2] }, M.darkSteel, 0, { cast: false }));
  });

  // --- Makaralar (dönen grup: gövde + mil + cıvata başları)
  const rollers = R.xs.map((x) => {
    const g = new THREE.Group();
    g.position.set(x, R.y, C.lineZ);
    cylinder(g, 'z', R.bodyRadius, beltWidth, M.steel, [0, 0, 0], R.segments);
    cylinder(g, 'z', R.shaftRadius, R.shaftZ[1] - R.shaftZ[0], M.steel, [0, 0, 0], 14);
    [R.shaftZ[0], R.shaftZ[1]].forEach((zz, i) => {
      const s = i === 0 ? -1 : 1;
      cylinder(g, 'z', R.boltRadius, 0.35, M.darkSteel, [0, 0, zz - C.lineZ + s * 0.18], 6);
    });
    scene.add(g);
    return g;
  });
  // Rulman blokları (ray dış yüzünde)
  R.xs.forEach((x) => [C.rails.zA[0], C.rails.zB[1]].forEach((zf, i) => {
    const s = i === 0 ? -1 : 1;
    rbox(scene, [2.6, 2.6, C.endPlate.thickness], M.darkSteel, [x, R.y, zf + s * C.endPlate.thickness / 2], 0.2);
  }));

  // --- Bant: lastik kasnak yarım silindirleri, üst yüzey (dokulu), alt dönüş
  const cz = C.lineZ;
  halfCylinderZ(scene, R.outerRadius, beltWidth, M.rubber, [topX0, R.y, cz], -1, 28);
  halfCylinderZ(scene, R.outerRadius, beltWidth, M.rubber, [topX1, R.y, cz], 1, 28);
  range(scene, { x: [topX0, topX1], z: C.beltZ, y: [C.beltTopY - C.beltThickness, C.beltTopY] }, M.rubber, 0);
  range(scene, { x: [topX0, topX1], z: C.beltZ, y: [C.returnY, C.returnY + C.beltThickness] }, M.rubber, 0);

  const tex = beltTexture(C.textureTileCm, beltWidth);
  tex.repeat.set(topLen / C.textureTileCm, 1);
  const beltMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(topLen, beltWidth), beltMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set((topX0 + topX1) / 2, C.beltTopY + EPS, cz);
  top.receiveShadow = true;
  scene.add(top);

  // --- Redüktörlü DC motor (sürücü makara miline bağlı)
  const m = C.motor;
  const gb = m.gearbox, can = m.can, cap = m.cap;
  cylinder(scene, 'z', gb.radius, gb.z[1] - gb.z[0], M.steel, [m.axisX, m.axisY, (gb.z[0] + gb.z[1]) / 2], 24);
  cylinder(scene, 'z', can.radius, can.z[1] - can.z[0], M.darkSteel, [m.axisX, m.axisY, (can.z[0] + can.z[1]) / 2], 24);
  cylinder(scene, 'z', cap.radius, cap.z[1] - cap.z[0], M.plasticBlack, [m.axisX, m.axisY, (cap.z[0] + cap.z[1]) / 2], 20);
  range(scene, { x: m.bracket.x, z: m.bracket.z, y: m.bracket.y }, M.steel, 0.05);
  [-1, 1].forEach((s) => {
    const t = cylinder(scene, 'z', m.terminalR, 0.5, M.brass, [m.axisX + s * 0.5, m.axisY + 0.3, cap.z[1] + 0.25], 8);
    t.castShadow = false;
  });
  wire(scene, [[m.axisX - 0.5, m.axisY + 0.3, cap.z[1] + 0.4], [m.axisX - 1, m.axisY + 0.5, cap.z[1] + 1.5],
    [m.axisX - 2.5, 0.8, cap.z[1] + 3]], 0.09, M.wireRed, { segments: 14 });
  wire(scene, [[m.axisX + 0.5, m.axisY + 0.3, cap.z[1] + 0.4], [m.axisX + 1, m.axisY + 0.5, cap.z[1] + 1.5],
    [m.axisX - 1.5, 0.8, cap.z[1] + 3.2]], 0.09, M.wireBlack, { segments: 14 });
  [[m.bracket.x[0] + 0.4, m.bracket.z[0] + 0.4], [m.bracket.x[1] - 0.4, m.bracket.z[1] - 0.4]]
    .forEach(([x, z]) => screw(scene, M, [x, m.bracket.y[1], z], 'y', 0.25));

  // Yan kılavuzlar: ürünün bant dışına kaymasını önler; istasyonda itici ve cep boşlukları (fizik gövdesi config ile aynı)
  const gd = BELT.guide;
  const guide = (xs, z) => range(scene, { x: xs, z, y: [C.rails.y[1], C.beltTopY + gd.height] }, M.aluminum, 0.05);
  gd.minusZ.forEach((xs) => guide(xs, [C.beltZ[0] - gd.thickness, C.beltZ[0]]));
  gd.plusZ.forEach((xs) => guide(xs, [C.beltZ[1], C.beltZ[1] + gd.thickness]));

  // Ray üst vidaları
  for (let x = rx0 + 3; x < rx1; x += 8) {
    screw(scene, M, [x, C.rails.y[1], (C.rails.zA[0] + C.rails.zA[1]) / 2], 'y', 0.25);
    screw(scene, M, [x, C.rails.y[1], (C.rails.zB[0] + C.rails.zB[1]) / 2], 'y', 0.25);
  }

  return { beltTexture: tex, rollers, beltMaterial: beltMat };
}
