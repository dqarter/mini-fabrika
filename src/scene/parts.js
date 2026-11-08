import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EPS } from '../config.js';

// Ortak yapı taşları: kutu, silindir, vida, servo, PCB, kablo ---------------

export function addMesh(parent, geo, mat, pos = [0, 0, 0], { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Merkezi pos olan yuvarlatılmış kutu. r=0 ise düz kutu
export function rbox(parent, size, mat, pos, r = 0.08, opts) {
  const geo = r > 0
    ? new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(r, Math.min(...size) / 2 - 0.001))
    : new THREE.BoxGeometry(...size);
  return addMesh(parent, geo, mat, pos, opts);
}

// {x:[a,b], z:[a,b], y:[a,b]} aralığından kutu
export function range(parent, { x, z, y }, mat, r = 0.08, opts) {
  return rbox(parent,
    [x[1] - x[0], y[1] - y[0], z[1] - z[0]], mat,
    [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], r, opts);
}

// Eksen: 'x' | 'y' | 'z'. pos silindirin merkezi
export function cylinder(parent, axis, radius, length, mat, pos, seg = 24, opts) {
  const geo = new THREE.CylinderGeometry(radius, radius, length, seg);
  const m = addMesh(parent, geo, mat, pos, opts);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}

// Yarım silindir (bant uçları için). Yarım daire +x (side=1) veya -x (side=-1) tarafında
export function halfCylinderZ(parent, radius, length, mat, pos, side = 1, seg = 20) {
  const geo = new THREE.CylinderGeometry(radius, radius, length, seg, 1, false,
    side > 0 ? 0 : Math.PI, Math.PI);
  const m = addMesh(parent, geo, mat, pos);
  m.rotation.x = Math.PI / 2;
  m.rotation.y = Math.PI / 2 * 0;
  return m;
}

// Soketli vida başı (eksen boyunca ince silindir + yarık)
export function screw(parent, M, pos, axis = 'y', r = 0.3) {
  const g = new THREE.Group();
  g.position.set(...pos);
  const head = cylinder(g, 'y', r, 0.14, M.steel, [0, 0.07, 0], 14);
  head.castShadow = false;
  addMesh(g, new THREE.BoxGeometry(r * 1.5, 0.05, r * 0.28), M.darkSteel, [0, 0.15, 0], { cast: false });
  if (axis === 'x') g.rotation.z = -Math.PI / 2;
  if (axis === 'z') g.rotation.x = Math.PI / 2;
  if (axis === '-z') g.rotation.x = -Math.PI / 2;
  if (axis === '-x') g.rotation.z = Math.PI / 2;
  parent.add(g);
  return g;
}

// Düz levha (doku taşıyıcı) ----------------------------------------------
export function plane(parent, tex, size, pos, rot = [0, 0, 0], extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, ...extra });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), m);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Kablo: noktalardan geçen tüp
export function wire(parent, points, radius, mat, { tension = 0.5, segments = 24 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension);
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  return addMesh(parent, geo, mat, [0, 0, 0], { receive: false });
}

// PCB kartı: kart + 4 delik. size = [w, d]; kalınlık 0.16. pos = alt yüzün ortası
export function pcb(parent, M, size, pos, mat, holeR = 0.15) {
  const g = new THREE.Group();
  g.position.set(...pos);
  const t = 0.16;
  rbox(g, [size[0], t, size[1]], mat, [0, t / 2, 0], 0.05);
  const hx = size[0] / 2 - 0.3, hz = size[1] / 2 - 0.3;
  [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].forEach(([x, z]) =>
    cylinder(g, 'y', holeR, t + EPS, M.darkSteel, [x, t / 2, z], 10, { cast: false }));
  parent.add(g);
  return g;
}

// SG90 mikro servo. Yerel eksen: gövde uzun ekseni X, derinlik Z, yukarı Y; taban y=0.
// Dönüş: shaft ekseni Y. Dönen boynuz (horn) grubu döndürülür.
export function servo(parent, M, { pos = [0, 0, 0], rotY = 0, scale = 1, hornLen = 2.4 } = {}) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);
  const W = 2.3, H = 2.2, D = 1.2;
  rbox(g, [W, H, D], M.servoBlue, [0, H / 2, 0], 0.1);
  rbox(g, [W + 0.9, 0.22, D], M.servoBlue, [0, H * 0.72, 0], 0.05);          // kulaklar
  [-1, 1].forEach((s) => cylinder(g, 'y', 0.12, 0.26, M.steel, [s * (W / 2 + 0.3), H * 0.72, 0], 10));
  const shaftX = W / 2 - 0.55;
  rbox(g, [1.0, 0.4, D * 0.9], M.servoBlue, [shaftX - 0.1, H + 0.2, 0], 0.08);  // dişli kovanı
  cylinder(g, 'y', 0.5, 0.25, M.servoBlue, [shaftX, H + 0.4, 0], 16);
  cylinder(g, 'y', 0.25, 0.3, M.steel, [shaftX, H + 0.6, 0], 12);
  const horn = new THREE.Group();
  horn.position.set(shaftX, H + 0.7, 0);
  rbox(horn, [hornLen, 0.15, 0.5], M.plasticWhite, [hornLen / 2 - 0.3, 0, 0], 0.06);
  cylinder(horn, 'y', 0.45, 0.15, M.plasticWhite, [0, 0, 0], 16);
  g.add(horn);
  // kablo
  const wc = [M.wireBrown, M.wireOrange, M.wireYellow];
  wc.forEach((m, i) =>
    wire(g, [[-W / 2, 0.8, (i - 1) * 0.22], [-W / 2 - 0.6, 0.6, (i - 1) * 0.3],
      [-W / 2 - 1.6, 0.25, (i - 1) * 0.3], [-W / 2 - 2.6, 0.2, (i - 1) * 0.28]], 0.07, m, { segments: 12 }));
  parent.add(g);
  return { group: g, horn };
}
