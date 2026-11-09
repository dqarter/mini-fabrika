import { describe, expect, it } from 'vitest';
import { ARM, ARM_A, ARM_B, ARM_TASKS, STORAGE } from '../src/config.js';
import { fk, ik, planJoint, planLinear } from '../src/core/armKinematics.js';

const DEG = Math.PI / 180;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;

// Radyal olarak taban tarafına approach kadar geri çekilmiş nokta (yatay giriş öncesi)
function approachPoint(spec, p, d = ARM_TASKS.approach) {
  const ux = p.x - spec.base[0], uz = p.z - spec.base[1], r = Math.hypot(ux, uz);
  return { x: p.x - (ux / r) * d, y: p.y, z: p.z - (uz / r) * d };
}

const rackCells = STORAGE.racks.flatMap((rk) => STORAGE.shelfTops.map((top, lv) => ({
  name: `${rk.id}${lv + 1}`,
  x: rk.center[0], z: rk.center[1],
  y: top + STORAGE.productOffsetY + 0.2,
})));

describe('Ters ve ileri kinematik', () => {
  it('IK sonucu FK ile aynı noktaya döner', () => {
    for (const spec of [ARM_A, ARM_B]) {
      for (const p of [{ x: 19.3, y: 2.2, z: -17 }, { x: 16, y: 2.4, z: 1 }]) {
        const q = ik(spec, p);
        if (q.error) continue;                       // erişilemeyen nokta bu testin konusu değil
        const t = fk(spec, q).tcp;
        expect(near(t.x, p.x, 1e-6) && near(t.y, p.y, 1e-6) && near(t.z, p.z, 1e-6)).toBe(true);
      }
    }
  });

  it('erişilemeyen nokta için hata döner', () => {
    expect(ik(ARM_A, { x: 60, y: 5, z: -8 }).error).toBe('erisilemez');
    expect(ik(ARM_A, { x: 18.5, y: 5, z: -8 }).error).toBeTruthy();
  });

  it('dönüş açıları eklem sınırlarının içinde', () => {
    const q = ik(ARM_A, ARM_TASKS.trayPick);
    expect(q.error).toBeUndefined();
    expect(q.shoulder / DEG).toBeGreaterThanOrEqual(ARM.limits.shoulder[0]);
    expect(q.shoulder / DEG).toBeLessThanOrEqual(ARM.limits.shoulder[1]);
    expect(q.elbow / DEG).toBeGreaterThanOrEqual(ARM.limits.elbow[0]);
    expect(q.elbow / DEG).toBeLessThanOrEqual(ARM.limits.elbow[1]);
  });
});

describe('Erişilebilirlik (spesifikasyondaki tüm görev noktaları)', () => {
  it('Kol A: OK kutusu alma noktası, tampon bırakma noktası ve yaklaşmaları', () => {
    for (const p of [ARM_TASKS.trayPick, ARM_TASKS.bufferSpot]) {
      expect(ik(ARM_A, p).error).toBeUndefined();
      expect(ik(ARM_A, approachPoint(ARM_A, p)).error).toBeUndefined();
      expect(ik(ARM_A, { ...p, y: p.y + ARM_TASKS.lift }).error).toBeUndefined();
    }
  });

  it('Kol B: tampon alma noktası ve 9 raf hücresi (yaklaşma ve kaldırma dahil)', () => {
    expect(ik(ARM_B, ARM_TASKS.bufferSpot).error).toBeUndefined();
    expect(ik(ARM_B, approachPoint(ARM_B, ARM_TASKS.bufferSpot)).error).toBeUndefined();
    for (const c of rackCells) {
      const e1 = ik(ARM_B, c).error, e2 = ik(ARM_B, approachPoint(ARM_B, c)).error;
      expect({ cell: c.name, e1, e2 }).toEqual({ cell: c.name, e1: undefined, e2: undefined });
    }
  });

  it('dinlenme pozları eklem sınırları içinde ve tampon bölgesinin dışında', () => {
    for (const spec of [ARM_A, ARM_B]) {
      const p = fk(spec, spec.home);
      const overBuffer = p.tcp.x > 12 && p.tcp.x < 20 && p.tcp.z > -2 && p.tcp.z < 4;
      expect(overBuffer).toBe(false);
      expect(spec.home.shoulder / DEG).toBeLessThanOrEqual(ARM.limits.shoulder[1]);
      expect(spec.home.elbow / DEG).toBeGreaterThanOrEqual(ARM.limits.elbow[0]);
    }
  });
});

describe('Hareket planlayıcı', () => {
  it('eklem hareketi hız ve ivme sınırlarını aşmaz, hedefe tam varır', () => {
    const from = { yaw: 0, shoulder: 60 * DEG, elbow: -90 * DEG };
    const to = { yaw: 90 * DEG, shoulder: 100 * DEG, elbow: -140 * DEG };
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

  it('doğrusal hareket tcp yolunu düz tutar', () => {
    const p0 = approachPoint(ARM_A, ARM_TASKS.trayPick), p1 = ARM_TASKS.trayPick;
    const plan = planLinear(ARM_A, p0, p1);
    expect(plan.error).toBeUndefined();
    let worst = 0;
    for (let i = 0; i <= 20; i++) {
      const q = plan.at((plan.duration * i) / 20);
      const t = fk(ARM_A, q).tcp;
      const u = (i / 20);
      // zaman-yol eğrisi quintic olduğu için orantı değil, doğruya uzaklık ölçülür
      const dx = p1.x - p0.x, dz = p1.z - p0.z, L = Math.hypot(dx, dz);
      const off = Math.abs((t.x - p0.x) * dz - (t.z - p0.z) * dx) / L;
      worst = Math.max(worst, off, Math.abs(t.y - p0.y));
      void u;
    }
    expect(worst).toBeLessThan(0.1);
  });

  it('erişilemeyen hedefe doğrusal hareket planı hata döner', () => {
    const plan = planLinear(ARM_A, { x: 16, y: 2.4, z: 1 }, { x: 60, y: 2.4, z: 1 });
    expect(plan.error).toBeTruthy();
  });
});
