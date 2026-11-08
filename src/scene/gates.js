import * as THREE from 'three';
import { EPS, GATES as G } from '../config.js';
import { labelTexture } from './materials.js';
import { plane, range, rbox, screw, servo } from './parts.js';

// Üstü açık, duvarlı kutu + dış etiketi
function bin(scene, M, spec, mat, labelBg) {
  const w = spec.wall;
  const [x0, x1] = spec.x, [z0, z1] = spec.z, [y0, y1] = spec.y;
  range(scene, { x: spec.x, z: spec.z, y: [y0, y0 + w] }, mat, 0.05);
  range(scene, { x: spec.x, z: [z0, z0 + w], y: [y0, y1] }, mat, 0.05);
  range(scene, { x: spec.x, z: [z1 - w, z1], y: [y0, y1] }, mat, 0.05);
  range(scene, { x: [x0, x0 + w], z: spec.z, y: [y0, y1] }, mat, 0.05);
  range(scene, { x: [x1 - w, x1], z: spec.z, y: [y0, y1] }, mat, 0.05);
  // ön (+x) yüz etiketi
  plane(scene, labelTexture(spec.label, { bg: labelBg, fg: '#fff', w: 160, h: 64, font: 'bold 34px Arial' }),
    [Math.min(3.2, z1 - z0 - 1), 1.3], [x1 + EPS, (y0 + y1) / 2, (z0 + z1) / 2], [0, Math.PI / 2, 0]);
}

// Ayırma kapıları: menteşeli panel + servo
export function createGates(scene, M) {
  bin(scene, M, G.okBox, M.binGreen, '#1b5e20');
  bin(scene, M, G.badBox, M.binRed, '#8e1b1b');

  const make = (spec, mat) => {
    const pivot = new THREE.Group();
    pivot.position.set(G.hingeX, G.panel.y0, spec.pivotZ);
    const dir = spec.pivotZ < (spec.z[0] + spec.z[1]) / 2 ? 1 : -1;   // panel pivottan hangi yöne uzanıyor
    rbox(pivot, [G.panel.thickness, G.panel.height, G.panel.length], mat,
      [0, G.panel.height / 2, dir * G.panel.length / 2], 0.06);
    rbox(pivot, [0.6, G.panel.height + 0.2, 0.6], M.steel, [0, G.panel.height / 2, 0], 0.15);   // menteşe pimi
    scene.add(pivot);
    // servo menteşenin üstünde
    const sv = servo(scene, M, { pos: [G.hingeX - 0.2, G.panel.y0 + G.panel.height + 0.2, spec.pivotZ], rotY: Math.PI / 2 });
    return { pivot, horn: sv.horn, spec };
  };
  const ok = make(G.ok, M.binGreen);
  const bad = make(G.bad, M.binRed);
  const set = (g, a) => { g.pivot.rotation.y = a; g.horn.rotation.y = a; };
  return {
    ok, bad,
    setOk: (open) => set(ok, open ? G.ok.openAngle : G.ok.closedAngle),
    setBad: (open) => set(bad, open ? G.bad.openAngle : G.bad.closedAngle),
  };
}
