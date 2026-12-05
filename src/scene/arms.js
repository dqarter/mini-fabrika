import * as THREE from 'three';
import { ARM as A } from '../config.js';
import { cylinder, rbox, screw, wire } from './parts.js';

// EEZYbotARM MK2 görünümünde kol (3D baskı). Yerel eksen: ileri = +X, omuz/dirsek ekseni = Z, yaw = Y.
// Açılar radyan. shoulder: ana kolun yatayla açısı; elbow: ön kolun ana kola göre açısı. Tutucu paralel bağla yatay.
const MG996R = [4.0, 3.7, 2.0];   // servo gövdesi (cm)

export function createArm(scene, M) {
  const root = new THREE.Group();
  root.position.set(A.base[0], 0, A.base[1]);
  scene.add(root);

  // Sabit taban: gövde, taban servosu dişli kutusu, vidalar, kablo
  const bb = A.baseBody;
  cylinder(root, 'y', bb.radius, bb.height, M.printGrey, [0, bb.height / 2, 0], 40);
  rbox(root, MG996R, M.servoBlue, [-bb.radius + 0.8, MG996R[1] / 2 + 0.2, 0], 0.15);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    screw(root, M, [Math.cos(a) * (bb.radius - 0.6), bb.height + 0.01, Math.sin(a) * (bb.radius - 0.6)], 'y', 0.22);
  }
  wire(root, [[-bb.radius, 1.2, 0.8], [-bb.radius - 1.5, 0.5, 2], [-bb.radius - 3, 0.35, 4]], 0.14, M.wireBlack, { segments: 12 });

  const yawG = new THREE.Group();
  yawG.position.y = bb.height;
  root.add(yawG);
  cylinder(yawG, 'y', A.turntable.radius, A.turntable.height, M.printOrange, [0, A.turntable.height / 2, 0], 36);

  // Omuz kuleleri ve iki MG996R (omuz, dirsek) kulelerin dış yanlarında
  const half = A.link.gap / 2, t = A.link.thickness, w = A.link.width;
  const shY = A.turntable.height + A.shoulderY;
  [-1, 1].forEach((s) => {
    rbox(yawG, [3.2, shY + 0.6, t], M.printOrange, [0, (shY + 0.6) / 2, s * (half + t / 2)], 0.3);
    rbox(yawG, [MG996R[0], MG996R[1], MG996R[2]], M.servoBlue, [-0.6, shY - 0.4, s * (half + t + MG996R[2] / 2)], 0.15);
  });

  const sh = new THREE.Group();
  sh.position.y = shY;
  yawG.add(sh);
  cylinder(sh, 'z', 0.4, A.link.gap + 4 * t + 2 * MG996R[2], M.steel, [0, 0, 0], 14);

  // Bağlantı: iki plaka (orta yüzeyden zOff), uçlarda göbek
  const plates = (parent, length, zOff, mat) => [-1, 1].forEach((s) =>
    rbox(parent, [length + w, w, t], mat, [length / 2, 0, s * zOff], w / 2 - 0.02));

  const upper = new THREE.Group(); sh.add(upper);
  plates(upper, A.upperLength, half - t / 2, M.printOrange);

  const elbow = new THREE.Group(); elbow.position.x = A.upperLength; upper.add(elbow);
  cylinder(elbow, 'z', 0.35, A.link.gap + 2 * t, M.steel, [0, 0, 0], 12);
  plates(elbow, A.foreLength, half - t * 1.6, M.printOrange);

  // Bilek ve tutucu (paralel bağ: her zaman yatay)
  const wrist = new THREE.Group(); wrist.position.x = A.foreLength; elbow.add(wrist);
  cylinder(wrist, 'z', 0.35, A.link.gap, M.steel, [0, 0, 0], 12);
  const bodyLen = A.gripperLength - A.fingers.length;
  const grip = new THREE.Group(); grip.position.x = A.wristOffset; wrist.add(grip);
  rbox(grip, [bodyLen, 1.4, 2 * (A.fingers.openHalf + A.fingers.thickness) + 0.4], M.printOrange, [bodyLen / 2, 0, 0], 0.15);
  rbox(grip, [2.3, 1.2, 2.2], M.servoBlue, [bodyLen / 2, 1.3, 0], 0.1);    // SG90 tutucu servosu
  const fingers = [-1, 1].map((s) => {
    const f = new THREE.Group();
    f.position.set(bodyLen, 0, 0);            // ped merkezi = tcp (bilekten tcpOffset)
    rbox(f, [A.fingers.length, A.fingers.width, A.fingers.thickness], M.printOrange, [A.fingers.length / 2, 0, 0], 0.08);
    rbox(f, [A.fingers.length * 0.6, A.fingers.width * 0.8, 0.12], M.gripperPad, [A.fingers.length / 2, 0, -s * (A.fingers.thickness / 2 + 0.05)], 0.03);
    grip.add(f);
    f.userData.side = s;
    return f;
  });

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // yaw, shoulder, elbow: radyan. grip: 0 (kapalı) .. 1 (açık). holdHalf: tutulan ürünün yarım genişliği;
  // parmaklar bunun altına kapanmaz (ürün parmakları durdurur).
  const state = { yaw: 0, shoulder: 0, elbow: 0, grip: 1, holdHalf: 0 };
  const halfOf = (g) => A.fingers.closedHalf + g * (A.fingers.openHalf - A.fingers.closedHalf);
  function setAngles(a = {}) {
    Object.assign(state, a);
    yawG.rotation.y = state.yaw;
    sh.rotation.z = state.shoulder;
    elbow.rotation.z = state.elbow;
    wrist.rotation.z = -(state.shoulder + state.elbow);        // paralel bağ: tutucu yatay kalır
    const h = Math.max(halfOf(state.grip), state.holdHalf);
    fingers.forEach((f) => { f.position.z = f.userData.side * (h + A.fingers.thickness / 2); });
  }
  setAngles(A.home);

  return { root, setAngles };
}
