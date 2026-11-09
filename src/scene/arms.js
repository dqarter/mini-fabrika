import * as THREE from 'three';
import { ARM as A, EPS } from '../config.js';
import { cylinder, rbox, screw, wire } from './parts.js';

// Eklemli robot kol. Yerel eksen: ileri = +X, omuz/dirsek/bilek ekseni = Z, yaw = Y.
// Açılar radyan. IK (Aşama 5) bu rigin setAngles/tcp arayüzünü kullanacak.
//   yaw: tabla dönüşü, shoulder: yatayla açı (yukarı +), elbow/wrist: bir önceki bağlantıya göre
export function createArm(scene, M, spec) {
  const root = new THREE.Group();
  root.position.set(spec.base[0], 0, spec.base[1]);
  scene.add(root);

  // Sabit taban (spec: silindir r=2.2, y 0..3)
  cylinder(root, 'y', A.base.radius, A.base.height, M.armBase, [0, A.base.height / 2, 0], 32);
  cylinder(root, 'y', A.base.ringRadius, A.base.ringHeight, M.steel, [0, A.base.height - A.base.ringHeight / 2 + 0.02, 0], 32);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    screw(root, M, [Math.cos(a) * 1.5, A.base.height + 0.02, Math.sin(a) * 1.5], 'y', 0.2);
  }
  wire(root, [[A.base.radius, 0.6, 0], [A.base.radius + 1.2, 0.2, 0.4], [A.base.radius + 3, 0.15, 1.2]], 0.12, M.wireBlack, { segments: 12 });

  const yawG = new THREE.Group();
  yawG.position.y = A.base.height;
  root.add(yawG);
  cylinder(yawG, 'y', A.turntable.radius, A.turntable.height, M.aluminum, [0, A.turntable.height / 2, 0], 28);

  // Omuz dikmeleri
  const half = A.plate.gap / 2;
  const t = A.plate.thickness;
  const sh = new THREE.Group();
  sh.position.y = A.turntable.height + A.shoulderY;
  yawG.add(sh);
  [-1, 1].forEach((s) =>
    rbox(yawG, [1.8, A.shoulderY + 1.2, t], M.armPlate, [0, A.turntable.height + (A.shoulderY + 1.2) / 2 - 0.6 + 0.6, s * (half + t / 2)], 0.35));

  // Bir bağlantı: iki levha + servo + göbek. depth = levhaların iç içe geçme derecesi
  const link = (parent, length, depth, jointServo = true) => {
    const zOff = half + t / 2 + depth * (t + 0.05);
    [-1, 1].forEach((s) => rbox(parent, [length + A.plate.height, A.plate.height, t], M.armPlate,
      [length / 2, 0, s * zOff], A.plate.height / 2 - 0.02));
    // Eklem: servo gövdesi (iki levha arasında), göbek, vida başları, boynuz
    if (jointServo) {
      rbox(parent, [2.3, 1.2, 2.2], M.servoBlue, [-0.6, 0, 0], 0.1);
      cylinder(parent, 'z', 0.55, half * 2 + 2 * (depth + 1) * (t + 0.05) + 0.4, M.steel, [0, 0, 0], 14);
      cylinder(parent, 'z', A.jointRadius * 0.7, 0.1, M.plasticWhite, [0, 0, zOff + t / 2 + 0.1], 18);
      cylinder(parent, 'z', 0.25, 0.14, M.darkSteel, [0, 0, zOff + t / 2 + 0.2], 8);
    }
  };

  link(sh, 0.01, 0, true);                        // omuz göbeği
  const upper = new THREE.Group(); sh.add(upper);
  link(upper, A.upperLength, 0, false);

  const elbow = new THREE.Group(); elbow.position.x = A.upperLength; upper.add(elbow);
  link(elbow, A.foreLength, 1, true);

  const wrist = new THREE.Group(); wrist.position.x = A.foreLength; elbow.add(wrist);
  link(wrist, 1.2, 2, true);
  // Tutucu gövdesi ve iki parmak
  const gripperBodyLen = A.gripperLength - A.fingers.length;
  const grip = new THREE.Group(); grip.position.x = 0.9; wrist.add(grip);
  rbox(grip, [gripperBodyLen, 1.3, 2.6], M.servoBlue, [gripperBodyLen / 2, 0, 0], 0.12);
  const fingers = [-1, 1].map((s) => {
    const f = new THREE.Group();
    f.position.set(gripperBodyLen, 0, s * (A.fingers.openHalf + A.fingers.thickness / 2));
    rbox(f, [A.fingers.length, A.fingers.width, A.fingers.thickness], M.aluminum, [A.fingers.length / 2, 0, 0], 0.06);
    rbox(f, [A.fingers.length * 0.55, A.fingers.width * 0.8, 0.12], M.gripperPad, [A.fingers.length * 0.72, 0, -s * (A.fingers.thickness / 2 + 0.05)], 0.03);
    grip.add(f);
    return f;
  });
  // tcp: ped merkezi (parmak uçlarından yarım ped boyu geride)
  const tcp = new THREE.Object3D();
  tcp.position.set(A.gripperLength - A.fingers.length / 2, 0, 0);
  grip.add(tcp);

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
    const half = Math.max(halfOf(state.grip), state.holdHalf);
    fingers.forEach((f, i) => { f.position.z = (i === 0 ? -1 : 1) * (half + A.fingers.thickness / 2); });
    return half;
  }
  setAngles(spec.home);

  return { root, yawG, tcp, state, setAngles, halfOf, id: spec.id };
}
