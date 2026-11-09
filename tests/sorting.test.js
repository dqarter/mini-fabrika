import { beforeAll, describe, expect, it } from 'vitest';
import { GATES, INSPECTION, PUSHER, TIMING } from '../src/config.js';
import { crankSliderX } from '../src/core/actuators.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim } from '../src/core/sim.js';
import { LineController } from '../src/core/stateMachine.js';
import { Esp32Line } from '../src/mock/esp32Line.js';
import { YoloMock } from '../src/mock/yolo.js';
import { createPhysics } from '../src/scene/physics.js';
import { createProductFlow } from '../src/scene/productFlow.js';

// Gerçek Rapier fiziği ile (görsel yok) tüm hat: besleme -> bant -> IR -> YOLO -> ayırma -> kutular
async function buildPlant({ seed = 5, defectRate = 0.5, accuracy = 1 } = {}) {
  const sim = new Sim({ seed });
  const bus = new EventBus(sim);
  const physics = await createPhysics();
  const flow = createProductFlow({ physics, sim });
  flow.setDefectRate(defectRate);
  const crank = { shaftX: PUSHER.shaft.x, ...PUSHER.crank };
  const hw = {
    irBlocked: () => physics.irBlocked(),
    setBelt: (v) => physics.setBeltSpeed(v),
    setPusherAngle: (deg) => physics.setPaddleX(crankSliderX(deg, crank)),
    setGates: (a, b) => physics.setGates(a, b),
  };
  physics.setPaddleX(crankSliderX(PUSHER.restAngleDeg, crank), true);
  const fw = new Esp32Line({ sim, bus, hw });
  const vision = new YoloMock({ sim, camera: { snapshot: () => flow.snapshot() } });
  vision.accuracy = accuracy;
  const line = new LineController({ sim, bus, vision });
  sim.addSystem((dt) => fw.step(dt));
  const events = [];
  bus.subscribe('fabrika/konveyor/durum', (p) => events.push(p));
  const run = (seconds) => {
    const n = Math.round(seconds / TIMING.fixedStep);
    for (let i = 0; i < n; i++) {
      sim.step(TIMING.fixedStep); physics.step(TIMING.fixedStep); flow.update(TIMING.fixedStep);
      // Kol A yok: OK kutusundaki ürünü kısa süre sonra "alır" (dolu kutu rampayı tıkar, gerçekte Kol A boşaltır)
      if (i % 120 === 0) for (const [rec, info] of [...flow.items]) if (info.bin === 'ok' && sim.time - info.binSince > 4) flow.remove(rec);
    }
  };
  return { sim, bus, physics, flow, fw, line, events, run };
}

describe('Fizikle ayırma (Rapier, headless)', () => {
  let plant;
  beforeAll(async () => {
    plant = await buildPlant();
    plant.line.start();
    plant.run(220);
  }, 120000);

  it('çok sayıda ürün işlenir ve her iki kutuya da ürün girer', () => {
    const { stats } = plant.flow;
    expect(stats.ok + stats.hatali).toBeGreaterThanOrEqual(15);
    expect(stats.ok).toBeGreaterThan(3);
    expect(stats.hatali).toBeGreaterThan(3);
  });

  it('doğru sınıflanan her ürün doğru kutuya girer (OK -> OK kutusu, HATALI -> hatalı kutusu)', () => {
    expect(plant.flow.wrongBin.count).toBe(0);
  });

  it('ESP32 her karar için yönlendirme olayı yayınlar, kayıp ürün yok', () => {
    const routed = plant.events.filter((e) => e.olay === 'urun_yonlendirildi');
    expect(routed.length).toBeGreaterThanOrEqual(15);
    expect(routed.some((e) => e.hedef === 'kayip')).toBe(false);
    expect(routed.filter((e) => e.hedef === 'hatali_kutusu').every((e) => e.sonuc === INSPECTION.labels.bad)).toBe(true);
    expect(routed.filter((e) => e.hedef === 'ok_kutusu').every((e) => e.sonuc === INSPECTION.labels.ok)).toBe(true);
  });

  it('bantta unutulmuş ürün kalmaz (hat tıkanmaz)', () => {
    const stuck = [...plant.flow.items.keys()].filter((r) => {
      const t = r.body.translation();
      return t.x > -10 && t.x < 16 && t.z < -14 && t.y > 2.5;      // bant üstünde duran
    });
    expect(stuck.length).toBeLessThanOrEqual(2);                   // hat sürekli çalıştığı için en çok akışta olanlar
  });
});

describe('Kapı konumları', () => {
  it('kapalı OK kapısı bant sonunda ürünü durdurur, açılınca ürün OK kutusuna kayar', async () => {
    const p = await buildPlant({ defectRate: 0 });
    p.fw.step = () => {};                          // yazılımı devre dışı bırak, kapı ve bandı elle sür
    p.physics.setBeltSpeed(6);
    const rec = p.flow.spawn(0, 4.2, -17, { defective: false });
    for (let i = 0; i < 120 * 4; i++) { p.sim.step(1 / 120); p.physics.step(1 / 120); }
    let t = rec.body.translation();
    expect(t.x).toBeGreaterThan(12);
    expect(t.x).toBeLessThan(14.2);                // kapıya dayanmış
    // kapıyı aç
    p.physics.setGates(1, 0);
    for (let i = 0; i < 120 * 3; i++) { p.sim.step(1 / 120); p.physics.step(1 / 120); p.flow.update(1 / 120); }
    t = rec.body.translation();
    expect(t.x).toBeGreaterThan(GATES.okBox.x[0]);
    expect(t.z).toBeGreaterThan(GATES.okBox.z[0]);
    expect(t.z).toBeLessThan(GATES.okBox.z[1]);
  }, 60000);
});
