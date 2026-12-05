import { ARM, ARM_TASKS, PRODUCT } from '../config.js';
import { fk } from '../core/armKinematics.js';

// Kolun fiziksel tarafı (görsel yok, three yok): tutucu parmakları ürünü tutar/bırakır.
// Parmaklar kapanırken ürün tolerans içindeyse ürün kinematik olur ve tutucuyu izler (sürtünme tutuşu değil,
// tutuş kontrolü: eksen, ped boyu, dikey ve yön toleransları). Parmaklar ürünü geçemez (yarım açıklık >= ürün yarısı).
const productHalf = PRODUCT.size[0] / 2;
const { closedHalf, openHalf } = ARM.fingers;
const halfOf = (g) => closedHalf + g * (openHalf - closedHalf);
const RELEASE_MARGIN = 0.12, GRASP_MARGIN = 0.02;   // cm: parmak-ürün temas eşikleri

export function createArmPlant({ physics }) {
  const state = { yaw: ARM.home.yaw, shoulder: ARM.home.shoulder, elbow: ARM.home.elbow, grip: ARM.home.grip };
  let held = null;

  // tcp çerçevesi: ileri f (radyal), yan s (parmak ekseni)
  const frame = () => {
    const tcp = fk(state).tcp;
    const c = Math.cos(state.yaw), s = Math.sin(state.yaw);
    return { tcp, f: { x: c, z: -s }, s: { x: s, z: c } };
  };

  function graspable(rec) {
    const { tcp, f, s } = frame();
    const t = rec.body.translation();
    const d = { x: t.x - tcp.x, y: t.y - tcp.y, z: t.z - tcp.z };
    const tol = ARM_TASKS.graspTol;
    if (Math.abs(d.x * s.x + d.z * s.z) > tol.axis || Math.abs(d.x * f.x + d.z * f.z) > tol.radial || Math.abs(d.y) > tol.vertical) return false;
    // yön: ürünün Y dönüşü ile tutucu yönü 90'ın katı kadar uyumlu olmalı
    const q = rec.body.rotation();
    const diff = Math.abs(((yawOf(q) - state.yaw) * 180 / Math.PI) % 90);
    return Math.min(diff, 90 - diff) <= ARM_TASKS.maxAlignDeg;
  }

  // Tutulan ürün: tutuş anındaki dikey fark ve yön farkı korunur, tutucuyla birlikte döner
  let heldDy = 0, heldYaw = 0;
  const yawOf = (q) => 2 * Math.atan2(q.y, q.w);
  function heldPose() {
    const { tcp } = frame();
    const h = (state.yaw + heldYaw) / 2;
    return { p: { x: tcp.x, y: tcp.y + heldDy, z: tcp.z }, q: { x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) } };
  }

  return {
    state,
    get held() { return held; },
    setAngles(q) { state.yaw = q.yaw; state.shoulder = q.shoulder; state.elbow = q.elbow; },
    setGrip(g) { state.grip = Math.min(1, Math.max(0, g)); },
    // Parmakların gerçek yarım açıklığı (geri bildirim): tutulan ürün parmakları durdurur
    gripHalf() { return Math.max(halfOf(state.grip), held ? productHalf : 0); },
    // Her fizik adımında
    step() {
      if (!held && halfOf(state.grip) <= productHalf + GRASP_MARGIN) {
        const { tcp } = frame();
        const rec = physics.nearestProduct(tcp, PRODUCT.size[0]);
        if (rec && graspable(rec)) {
          held = rec; heldDy = rec.body.translation().y - tcp.y; heldYaw = yawOf(rec.body.rotation()) - state.yaw;
          physics.holdProduct(rec);
        }
      }
      if (held && halfOf(state.grip) > productHalf + RELEASE_MARGIN) { physics.releaseProduct(held); held = null; }
      if (held) { const { p, q } = heldPose(); physics.setHeldPose(held, p, q); }
    },
  };
}
