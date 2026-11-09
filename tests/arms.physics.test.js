import { beforeAll, describe, expect, it } from 'vitest';
import { ARM_A, ARM_B, ARM_TASKS, BUFFER, PRODUCT, STORAGE, TIMING } from '../src/config.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim } from '../src/core/sim.js';
import { Esp32Depo, cellPoint } from '../src/mock/esp32Depo.js';
import { createArmPlant } from '../src/scene/armPlant.js';
import { createPhysics } from '../src/scene/physics.js';
import { createProductFlow } from '../src/scene/productFlow.js';

// Tepsi -> Kol A -> tampon -> Kol B -> raf hücresi: gerçek fizik, gerçek IK ve servo hız sınırlarıyla
async function buildArms() {
  const sim = new Sim({ seed: 11 });
  const bus = new EventBus(sim);
  const physics = await createPhysics();
  const flow = createProductFlow({ physics, sim });
  // magazindeki başlangıç ürünlerini kaldır: test yalnızca elle konan ürünle çalışır
  for (const rec of [...flow.items.keys()]) flow.remove(rec);
  const plants = { A: createArmPlant({ spec: ARM_A, physics }), B: createArmPlant({ spec: ARM_B, physics }) };
  const hw = {
    setArm: (id, q) => { plants[id].setAngles(q); plants[id].setGrip(q.grip); },
    gripHalf: (id) => plants[id].gripHalf(),
    bufferOccupied: () => physics.bufferOccupied(),
  };
  const depo = new Esp32Depo({ sim, bus, hw });
  const events = [];
  bus.subscribe('fabrika/depo/durum', (p) => events.push({ t: sim.time, ...p }));
  bus.subscribe('fabrika/tampon/durum', (p) => events.push({ t: sim.time, tampon: p.durum }));
  sim.addSystem((dt) => depo.step(dt));
  const run = (seconds) => {
    const n = Math.round(seconds / TIMING.fixedStep);
    for (let i = 0; i < n; i++) { sim.step(TIMING.fixedStep); plants.A.step(); plants.B.step(); physics.step(TIMING.fixedStep); }
  };
  // Verilen kol 'tamam' ya da 'hata' diyene kadar çalıştır
  const runUntilDone = (kol, maxSeconds = 60) => {
    const start = events.length;
    for (let t = 0; t < maxSeconds; t += 0.25) {
      run(0.25);
      const e = events.slice(start).find((x) => x.kol === kol && (x.durum === 'tamam' || x.durum === 'hata'));
      if (e) return e;
    }
    return null;
  };
  return { sim, bus, physics, flow, plants, depo, events, run, runUntilDone };
}

describe('Kol A: OK kutusundan tampona', () => {
  let w, rec, result;
  beforeAll(async () => {
    w = await buildArms();
    const tp = ARM_TASKS.trayPick;
    rec = w.flow.spawn(tp.x, tp.y - 0.7, tp.z, { defective: false });   // tepside tampon çubuğuna dayalı ürün
    w.run(1);                                                     // yerleşsin
    w.bus.publish('fabrika/depo/komut', { kol: 'A', hedef: 'tampon' });
    result = w.runUntilDone('A');
  }, 120000);

  it('görev tamamlanır (hata yok)', () => {
    expect(result).toBeTruthy();
    expect(result.durum).toBe('tamam');
  });

  it('ürün tampon plakasında, doğru konumda durur', () => {
    w.run(1);
    const t = rec.body.translation();
    expect(Math.abs(t.x - BUFFER.center[0])).toBeLessThan(0.6);
    expect(Math.abs(t.z - BUFFER.center[1])).toBeLessThan(0.6);
    expect(t.y).toBeGreaterThan(BUFFER.spot.y + 0.9);
    expect(t.y).toBeLessThan(BUFFER.spot.y + 1.6);
    expect(rec.held).toBeFalsy();
  });

  it('tampon sensörü "dolu" bildirir', () => {
    expect(w.events.some((e) => e.tampon === 'dolu')).toBe(true);
  });

  it('görev süresi gerçek servo hızlarıyla makul (3-40 sn)', () => {
    const start = w.events.find((e) => e.kol === 'A' && e.durum === 'mesgul');
    expect(result.t - start.t).toBeGreaterThan(3);
    expect(result.t - start.t).toBeLessThan(40);
  });
});

describe('Zincir: tepsi -> Kol A -> tampon -> Kol B -> raf (gerçek yön ve konumlarla)', () => {
  for (const cell of ['A3', 'B1', 'C2']) {
    it(`tepsideki ürün ${cell} hücresine taşınır`, async () => {
      const w = await buildArms();
      const tp = ARM_TASKS.trayPick;
      const rec = w.flow.spawn(tp.x, tp.y - 0.7, tp.z, { defective: false });
      w.run(1);
      w.bus.publish('fabrika/depo/komut', { kol: 'A', hedef: 'tampon' });
      expect((w.runUntilDone('A'))?.durum).toBe('tamam');
      w.run(1);
      w.bus.publish('fabrika/depo/komut', { kol: 'B', hedef: cell });
      const res = w.runUntilDone('B');
      expect(res?.durum).toBe('tamam');
      w.run(1.5);
      const t = rec.body.translation(), c = cellPoint(cell);
      expect(Math.hypot(t.x - c.x, t.z - c.z)).toBeLessThan(1.5);
      // tampon yeniden boş
      expect(w.physics.bufferOccupied()).toBe(false);
    }, 120000);
  }
});

describe('Kol B: tampondan raf hücresine (9 hücrenin tümü)', () => {
  const cells = STORAGE.racks.flatMap((r) => STORAGE.shelfTops.map((_, i) => `${r.id}${i + 1}`));
  for (const cell of cells) {
    it(`tampondan ${cell} hücresine yerleştirir`, async () => {
      const w = await buildArms();
      const bs = ARM_TASKS.bufferSpot;
      const rec = w.flow.spawn(bs.x, BUFFER.spot.y + 1.2, bs.z, { defective: false });
      w.run(1);
      w.bus.publish('fabrika/depo/komut', { kol: 'B', hedef: cell });
      const res = w.runUntilDone('B');
      expect(res?.durum).toBe('tamam');
      w.run(1.5);
      const t = rec.body.translation();
      const c = cellPoint(cell);
      const top = STORAGE.shelfTops[Number(cell.slice(1)) - 1];
      expect(Math.hypot(t.x - c.x, t.z - c.z)).toBeLessThan(1.5);          // hücrenin içinde
      expect(Math.abs(t.y - (top + PRODUCT.size[1] / 2))).toBeLessThan(0.5);   // tablanın üstünde durur
    }, 120000);
  }
});
