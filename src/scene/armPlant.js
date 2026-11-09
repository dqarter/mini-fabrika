import { ARM, ARM_TASKS, PRODUCT, STORAGE } from '../config.js';
import { fk } from '../core/armKinematics.js';
import { rackFrame } from '../core/geometry.js';

// Kolun fiziksel tarafı (görsel yok, three yok): tutucu parmakları ürünü tutar/bırakır.
// Parmaklar kapanırken ürün tolerans içindeyse ürün kinematik olur ve tutucuyu izler (sürtünme tutuşu değil,
// tutuş kontrolü: eksen, ped boyu, dikey ve yön toleransları). Parmaklar ürünü geçemez (yarım açıklık >= ürün yarısı).
const productHalf = PRODUCT.size[0] / 2;
const closedHalf = ARM.fingers.closedHalf, openHalf = ARM.fingers.openHalf;
const halfOf = (g) => closedHalf + g * (openHalf - closedHalf);
const DEG = Math.PI / 180;

export function createArmPlant({ spec, physics }) {
  const state = { yaw: spec.home.yaw, shoulder: spec.home.shoulder, elbow: spec.home.elbow, grip: spec.home.grip };
  let held = null;

  // tcp çerçevesi: ileri f (radyal), yan s (parmak ekseni)
  const frame = () => {
    const tcp = fk(spec, state).tcp;
    const c = Math.cos(state.yaw), s = Math.sin(state.yaw);
    return { tcp, f: { x: c, z: -s }, s: { x: s, z: c } };
  };

  // Ürün tutuş toleransında mı
  function graspable(rec) {
    const { tcp, f, s } = frame();
    const t = rec.body.translation();
    const d = { x: t.x - tcp.x, y: t.y - tcp.y, z: t.z - tcp.z };
    const axis = Math.abs(d.x * s.x + d.z * s.z), radial = Math.abs(d.x * f.x + d.z * f.z);
    if (axis > ARM_TASKS.graspTol.axis || radial > ARM_TASKS.graspTol.radial || Math.abs(d.y) > ARM_TASKS.graspTol.vertical) return false;
    // yön: ürünün Y dönüşü ile tutucu yönü 90'ın katı kadar uyumlu olmalı
    const q = rec.body.rotation();
    const yawP = 2 * Math.atan2(q.y, q.w);
    const diff = Math.abs(((yawP - state.yaw) * 180 / Math.PI) % 90);
    const dev = Math.min(diff, 90 - diff);
    return dev <= ARM_TASKS.maxAlignDeg;
  }

  function pose() {
    const { tcp } = frame();
    const h = state.yaw / 2;
    return { p: { x: tcp.x, y: tcp.y, z: tcp.z }, q: { x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) } };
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
      if (!held && halfOf(state.grip) <= productHalf + 0.02) {
        const { tcp } = frame();
        const rec = physics.nearestProduct(tcp, 3);
        if (rec && graspable(rec)) { held = rec; physics.holdProduct(rec); }
      }
      if (held && halfOf(state.grip) > productHalf + 0.12) {
        // Bırakma istasyonları eksen hizalıdır (tampon köşe kılavuzları, raf köşeleri): ürün en yakın 90 dereceye oturur
        const t = held.body.translation();
        // Bir rafın içindeyse rafın eksenine, değilse dünya eksenlerine (tampon) oturur
        let ref = 0;
        for (const rk of STORAGE.racks) {
          const { lx, lz } = rackFrame(rk).toLocal(t.x, t.z);
          if (Math.abs(lx) < rk.size[0] / 2 && Math.abs(lz) < rk.size[1] / 2) ref = rk.rot;
        }
        const snapped = ref + Math.round((state.yaw - ref) / (Math.PI / 2)) * (Math.PI / 2);
        physics.setHeldPose(held, t, { x: 0, y: Math.sin(snapped / 2), z: 0, w: Math.cos(snapped / 2) });
        held.body.setRotation({ x: 0, y: Math.sin(snapped / 2), z: 0, w: Math.cos(snapped / 2) }, true);
        physics.releaseProduct(held); held = null;
      }
      if (held) { const { p, q } = pose(); physics.setHeldPose(held, p, q); }
    },
    // Görsel için: parmakların fiziksel yarım açıklığı ve tutulan ürün
    halfForVisual: () => Math.max(halfOf(state.grip), held ? productHalf : 0),
    DEG,
  };
}
