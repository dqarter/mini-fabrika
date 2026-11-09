import { describe, expect, it } from 'vitest';
import { ARM, ARM_A, ARM_B, STORAGE } from '../src/config.js';
import { armSegments, ik } from '../src/core/armKinematics.js';
import { EventBus } from '../src/core/eventBus.js';
import { sceneObstacles } from '../src/core/obstacles.js';
import { Sim } from '../src/core/sim.js';
import { Esp32Depo } from '../src/mock/esp32Depo.js';

// Kol bağlantıları (omuz-dirsek, dirsek-bilek) planlanan tüm yollar boyunca sahne engellerine çarpmamalı.
// Bağlantı kesiti: dikeyde ±0.7 (levha 1.3 cm), yanal ±1.5 (iki levha + servo, yaklaşık 2.9 cm). Yanal yön
// kolun dönme düzlemine dik yatay eksendir (yaw'ın yan vektörü).
const LINK_THICK = 0.7, LINK_LATERAL = 1.5;
const GRIPPER_THICK = 0.7, GRIPPER_LATERAL = 1.3;
const MARGIN = 0.1;
const obstacles = sceneObstacles();

function dist(p, b) {
  // Döndürülmüş kutular (raflar) için noktayı kutunun yerel çerçevesine çevir
  const q = b.frame ? (({ lx, lz }) => ({ x: lx, z: lz }))(b.frame.toLocal(p.x, p.z)) : { x: p.x, z: p.z };
  const dx = Math.max(b.x[0] - q.x, 0, q.x - b.x[1]);
  const dy = Math.max(b.y[0] - p.y, 0, p.y - b.y[1]);
  const dz = Math.max(b.z[0] - q.z, 0, q.z - b.z[1]);
  return Math.hypot(dx, dy, dz);
}

// armId'nin kendi taban kutusu ve hedef istasyonu hariç kolun hangi engellere ne kadar yaklaştığı
function clearance(spec, q, ignore) {
  const segs = armSegments(spec, q);
  const side = { x: Math.sin(q.yaw), z: Math.cos(q.yaw) };          // yan eksen (dönme düzlemine dik, yatay)
  let worst = { margin: Infinity, who: '' };
  segs.forEach(([a, b], si) => {
    const r = si < 2 ? LINK_THICK : GRIPPER_THICK, lat = si < 2 ? LINK_LATERAL : GRIPPER_LATERAL;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, c = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
      for (const k of [-lat, 0, lat]) {
        const p = { x: c.x + side.x * k, y: c.y, z: c.z + side.z * k };
        for (const o of obstacles) {
          if (ignore(o, si)) continue;
          const m = dist(p, o) - r;
          if (m < worst.margin) worst = { margin: m, who: o.name };
        }
      }
    }
  });
  return worst;
}

const rackNames = STORAGE.racks.flatMap((r) => STORAGE.shelfTops.map((_, i) => `${r.id}${i + 1}`));

// Görevin tüm işlemlerini örnekleyip en kötü payı döndür
function sweepTask(depo, kol, hedef) {
  const arm = depo.arms[kol];
  const ops = kol === 'A' ? depo._planA(arm, hedef) : depo._planB(arm, hedef);
  const own = `kol${kol}_taban`;
  // Gripper (bilek-tcp) hedef istasyona girer: o istasyonun nesnelerini yok say. Bağlantılar için sayma.
  const target = kol === 'A' ? ['ok_', 'tampon_plaka'] : ['tampon_plaka', `raf${hedef?.[0]}_`];
  const ignore = (o, si) => o.name === own || (si === 2 && target.some((t) => o.name.startsWith(t)));
  let q = { ...arm.spec.home };
  let worst = { margin: Infinity, who: '', op: '' };
  ops.forEach((op, k) => {
    const m = depo._motion(arm.spec, op, q);          // firmware ile aynı hareket üretimi
    if (m?.error) throw new Error(`${kol}->${hedef} op ${k} (${op.type}): ${m.error}`);
    if (!m) return;
    for (let i = 0; i <= 30; i++) {
      const c = clearance(arm.spec, m.at((m.duration * i) / 30), ignore);
      if (c.margin < worst.margin) worst = { ...c, op: `${k}:${op.type}` };
    }
    q = m.at(m.duration);
  });
  return worst;
}

describe('Kol bağlantıları sahne engellerine çarpmaz', () => {
  const sim = new Sim();
  const bus = new EventBus(sim);
  const depo = new Esp32Depo({ sim, bus, hw: { setArm() {}, gripHalf: () => 1.5, bufferOccupied: () => false } });

  it('Kol A: OK kutusu -> tampon', () => {
    const w = sweepTask(depo, 'A', 'tampon');
    expect(`${w.who} @op ${w.op} pay=${w.margin.toFixed(2)}`).toMatch(/pay=(?!-)/);
  });

  for (const cell of rackNames) {
    it(`Kol B: tampon -> ${cell}`, () => {
      const w = sweepTask(depo, 'B', cell);
      expect(`${w.who} @op ${w.op} pay=${w.margin.toFixed(2)}`).toMatch(/pay=(?!-)/);
    });
  }

  it('dinlenme pozları engellerle çakışmaz', () => {
    for (const [kol, spec] of [['A', ARM_A], ['B', ARM_B]]) {
      const c = clearance(spec, spec.home, (o) => o.name === `kol${kol}_taban`);
      expect(c.margin).toBeGreaterThanOrEqual(MARGIN);
    }
  });

  it('tarama gerçekten çalışıyor: bilinen çakışmayı (kol bir rafın içinden) yakalar', () => {
    const q = ik(ARM_B, { x: -26, y: 4, z: 11 });              // raf A tablasının içi
    expect(q.error).toBeUndefined();
    const c = clearance(ARM_B, q, (o) => o.name === 'kolB_taban');
    expect(c.margin).toBeLessThan(MARGIN);
    void ARM;
  });
});
