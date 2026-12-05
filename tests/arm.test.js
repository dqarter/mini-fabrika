import { describe, expect, it } from 'vitest';
import { ARM, ARM_TASKS } from '../src/config.js';
import { fk, ik, limitError, planJoint, planLinear } from '../src/core/armKinematics.js';
import { Esp32Arm } from '../src/mock/esp32Arm.js';

const DEG = Math.PI / 180;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const P = ARM_TASKS.pocketPick, B = ARM_TASKS.binDrop;
const slots = ARM_TASKS.binSlots.map(([dx, dz]) => ({ ...B, x: B.x + dx, z: B.z + dz }));

describe('Ters ve ileri kinematik (EEZYbotARM MK2)', () => {
  it('IK sonucu FK ile aynı noktaya döner', () => {
    for (const p of [P, { ...P, y: ARM.carryY }, ...slots]) {
      const q = ik(p);
      expect(q.error).toBeUndefined();
      const t = fk(q).tcp;
      expect(near(t.x, p.x) && near(t.y, p.y) && near(t.z, p.z)).toBe(true);
    }
  });

  it('erişilemeyen ve sınır dışı noktalar için hata döner', () => {
    expect(ik({ x: 60, y: 5, z: -8 }).error).toBe('erisilemez');
    // taban 2:1 dişliyle ~90 derece döner: +x tarafı (yaw ~20 derece) dışarıda
    expect(ik({ x: 15, y: 8, z: 8 }).error).toBe('taban_siniri');
    // çok yakın ve alçak nokta: ön kol mutlak açı sınırını aşar
    expect(ik({ x: ARM.base[0], y: 3, z: ARM.base[1] - 14 }).error).toBe('dirsek_siniri');
  });

  it('görev noktaları ve dinlenme pozu eklem sınırlarının içinde (en az 2 derece payla)', () => {
    const margin = (q) => {
      const l = ARM.limits, fore = (q.shoulder + q.elbow) / DEG, sh = q.shoulder / DEG, yaw = q.yaw / DEG;
      return Math.min(yaw - l.yaw[0], l.yaw[1] - yaw, sh - l.shoulder[0], l.shoulder[1] - sh, fore - l.forearm[0], l.forearm[1] - fore);
    };
    expect(limitError(ARM.home)).toBeNull();
    for (const p of [P, { ...P, y: ARM.carryY }, ...slots, ...slots.map((s) => ({ ...s, y: ARM.carryY }))])
      expect(margin(ik(p))).toBeGreaterThan(2);
  });

  it('cepte ürün 1 cm kaymış olsa da tutuş noktası erişilebilir', () => {
    for (const dz of [-1, 1]) expect(ik({ ...P, z: P.z + dz }).error).toBeUndefined();
  });
});

describe('Kol görevi (cep -> hazne)', () => {
  it('her bırakma noktası için tüm hareketler planlanır', () => {
    ARM_TASKS.binSlots.forEach((_, slot) => {
      let q = { ...ARM.home };
      for (const op of Esp32Arm.plan(slot)) {
        const m = Esp32Arm.motion(op, q);
        expect(m?.error, `${slot}: ${op.type}`).toBeUndefined();
        if (m) q = m.at(m.duration);
      }
      expect(near(q.yaw, ARM.home.yaw) && near(q.shoulder, ARM.home.shoulder)).toBe(true);
    });
  });
});

describe('Hareket planlayıcı', () => {
  it('eklem hareketi hız ve ivme sınırlarını aşmaz, hedefe tam varır', () => {
    const from = { ...ARM.home }, to = ik(slots[0]);
    const plan = planJoint(from, to);
    const dt = 0.002;
    let prev = plan.at(0), prevV = null, maxV = 0, maxA = 0;
    for (let t = dt; t <= plan.duration + dt; t += dt) {
      const cur = plan.at(t);
      const v = ['yaw', 'shoulder', 'elbow'].map((k) => (cur[k] - prev[k]) / dt);
      maxV = Math.max(maxV, ...v.map(Math.abs));
      if (prevV) maxA = Math.max(maxA, ...v.map((x, i) => Math.abs(x - prevV[i]) / dt));
      prev = cur; prevV = v;
    }
    expect(maxV).toBeLessThanOrEqual(ARM.motion.vmaxDeg * DEG * 1.02);
    expect(maxA).toBeLessThanOrEqual(ARM.motion.amaxDeg * DEG * 1.05);
    const end = plan.at(plan.duration);
    expect(near(end.yaw, to.yaw) && near(end.shoulder, to.shoulder) && near(end.elbow, to.elbow)).toBe(true);
  });

  it('cebe dikey iniş tcp yolunu düz tutar', () => {
    const p0 = { ...P, y: ARM.carryY };
    const plan = planLinear(p0, P);
    expect(plan.error).toBeUndefined();
    let worst = 0;
    for (let i = 0; i <= 20; i++) {
      const t = fk(plan.at((plan.duration * i) / 20)).tcp;
      worst = Math.max(worst, Math.hypot(t.x - P.x, t.z - P.z));
    }
    expect(worst).toBeLessThan(0.1);
  });

  it('erişilemeyen hedefe doğrusal hareket planı hata döner', () => {
    expect(planLinear(P, { x: 60, y: 5, z: -8 }).error).toBeTruthy();
  });
});
