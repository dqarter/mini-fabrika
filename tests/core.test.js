import { describe, expect, it } from 'vitest';
import { BELT, CONVEYOR, FIRMWARE, INSPECTION, IR, POCKET, PRODUCT, PUSHER } from '../src/config.js';
import { YoloMock } from '../src/mock/yolo.js';
import { BeltMotor, Servo, crankSlider } from '../src/core/actuators.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim, createRng } from '../src/core/sim.js';
import { LineController, STATES } from '../src/core/stateMachine.js';
import { Esp32Line } from '../src/mock/esp32Line.js';

const DT = 1 / 120;
const run = (sim, seconds) => { for (let t = 0; t < seconds; t += DT) sim.step(DT); };

describe('Sim ve rng', () => {
  it('aynı tohum aynı diziyi üretir', () => {
    const a = createRng(5), b = createRng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('görevleri vade sırasıyla çalıştırır', () => {
    const sim = new Sim(); const out = [];
    sim.schedule(0.2, () => out.push('b'));
    sim.schedule(0.1, () => out.push('a'));
    run(sim, 0.5);
    expect(out).toEqual(['a', 'b']);
  });
  it('zaman damgası simülasyon saatinden gelir', () => {
    const sim = new Sim({ startIso: '2026-11-09T08:00:00' });
    run(sim, 1);
    expect(sim.iso()).toMatch(/^2026-11-09T08:00:0[01]/);
  });
});

describe('Olay veriyolu', () => {
  it('+ ve # kalıplarını destekler', () => {
    const sim = new Sim(); const bus = new EventBus(sim); const got = [];
    bus.subscribe('fabrika/+/durum', (_p, t) => got.push(t));
    bus.subscribe('fabrika/#', (_p, t) => got.push('#' + t));
    bus.publish('fabrika/konveyor/durum', { a: 1 });
    bus.publish('fabrika/pres/komut', {});
    expect(got).toEqual(['fabrika/konveyor/durum', '#fabrika/konveyor/durum', '#fabrika/pres/komut']);
  });
  it('gecikmeli teslim eder ve zaman damgası ekler', () => {
    const sim = new Sim(); const bus = new EventBus(sim); let got = null;
    bus.subscribe('x', (p) => { got = p; });
    bus.publish('x', { v: 1 }, { delay: 0.05 });
    expect(got).toBeNull();
    run(sim, 0.1);
    expect(got.v).toBe(1);
    expect(got.zaman).toBeTruthy();
  });
});

describe('Eyleyiciler', () => {
  it('servo hız sınırını aşmaz', () => {
    const s = new Servo({ angle: 0, rateDegPerSec: 100 });
    s.setTarget(90);
    s.step(0.1);
    expect(s.angle).toBeCloseTo(10);
    for (let i = 0; i < 200; i++) s.step(0.1);
    expect(s.angle).toBe(90);
    expect(s.settled).toBe(true);
  });
  it('bant motoru ivmeyle hızlanır, hedefi aşmaz', () => {
    const m = new BeltMotor();
    m.command({ run: true });
    m.step(BELT.accelTime / 2);
    expect(m.speed).toBeCloseTo(BELT.nominalSpeed / 2, 3);
    for (let i = 0; i < 100; i++) m.step(0.1);
    expect(m.speed).toBe(BELT.nominalSpeed);
    m.command({ run: false });
    for (let i = 0; i < 100; i++) m.step(0.1);
    expect(m.speed).toBe(0);
  });
  it('krank-kayar kızak itme açısında ileri, dinlenmede geride; kürek ürünü cebe taşır', () => {
    const cfg = { shaft: PUSHER.shaft.z, ...PUSHER.crank };
    const front = (deg) => crankSlider(deg, cfg) + PUSHER.paddle.frontOffset;
    expect(front(PUSHER.restAngleDeg)).toBeLessThan(CONVEYOR.beltZ[0]);                 // dinlenmede bandın dışında
    // itmede ürünün arka yüzü cebin huni bölgesini geçer
    expect(front(PUSHER.pushAngleDeg)).toBeGreaterThanOrEqual(POCKET.funnel.z[1] - 1e-9);
    expect(front(PUSHER.pushAngleDeg) + PRODUCT.size[2]).toBeLessThan(POCKET.stop.z[0] + 0.01);
  });
});

// Basit 1B hat: fiziksiz referans model (donanım + durum makinesi testi için).
// Ürün bantta x boyunca ilerler; itici tam itme açısına varınca istasyondaki ürün cebe geçer.
function makeLine({ accuracy = INSPECTION.accuracy, vision = null } = {}) {
  const sim = new Sim({ seed: 3 });
  const bus = new EventBus(sim);
  const world = { beltSpeed: 0, pusher: PUSHER.restAngleDeg, belt: [], pocket: null };
  const half = PRODUCT.size[0] / 2;
  const hw = {
    irBlocked: () => world.belt.some((p) => Math.abs(p.x - IR.x) < half),
    pocketOccupied: () => world.pocket !== null,
    setBelt: (v) => { world.beltSpeed = v; },
    setPusherAngle: (a) => { world.pusher = a; },
  };
  const fw = new Esp32Line({ sim, bus, hw });
  const camera = {
    snapshot: () => {
      const p = world.belt.find((q) => Math.abs(q.x - IR.x) < INSPECTION.snapshotRadius);
      return p ? { id: p.id, defective: p.defective } : null;
    },
  };
  const yolo = vision ?? Object.assign(new YoloMock({ sim, camera }), { accuracy });
  const line = new LineController({ sim, bus, vision: yolo });
  sim.addSystem((dt) => {
    fw.step(dt);
    world.belt.forEach((p) => { p.x += world.beltSpeed * dt; });
    if (world.pusher === PUSHER.pushAngleDeg) {
      const p = world.belt.find((q) => Math.abs(q.x - IR.x) < half);
      if (p) { world.belt = world.belt.filter((q) => q !== p); world.pocket = p; }
    }
  });
  let nextId = 1;
  const put = (defective = false) => world.belt.push({ id: nextId++, x: CONVEYOR.roller.xs[0] + 2, defective });
  const events = [], decisions = [], pocket = [];
  bus.subscribe('fabrika/konveyor/durum', (p) => events.push({ t: sim.time, ...p }));
  bus.subscribe('fabrika/konveyor/karar', (p) => decisions.push({ t: sim.time, ...p }));
  bus.subscribe('fabrika/tampon/durum', (p) => pocket.push(p.durum));
  const routed = () => events.filter((e) => e.olay === 'urun_yonlendirildi');
  return { sim, bus, world, fw, line, events, decisions, pocket, put, routed };
}

// Hiç yanıt vermeyen model (bağlantı koptu)
const silentVision = { inspect() {} };

describe('Hat durum makinesi + sahte ESP32', () => {
  it('ürün IR noktasında ortalanarak durur ve olaylar sırayla gelir', () => {
    const { sim, world, line, events, put } = makeLine();
    line.start(); put();
    for (let t = 0; t < 10 && line.state !== STATES.DENETIM; t += DT) sim.step(DT);
    const names = events.map((e) => e.olay);
    expect(names).toContain('bant_basladi');
    expect(names.indexOf('bant_durdu')).toBeGreaterThan(names.indexOf('urun_geldi'));
    expect(line.state).toBe(STATES.DENETIM);
    expect(world.beltSpeed).toBe(0);
    expect(Math.abs(world.belt[0].x - IR.x)).toBeLessThan(0.3);
  });

  it('OK kararında ürün cebe itilir, cep "dolu" bildirilir ve bant devam eder', () => {
    const { sim, world, line, put, routed, pocket } = makeLine({ accuracy: 1 });
    line.start(); put(false);
    run(sim, 8);
    expect(world.pocket?.id).toBe(1);
    expect(routed().map((e) => e.hedef)).toEqual(['cep']);
    expect(pocket).toEqual(['dolu']);
    expect(world.pusher).toBe(PUSHER.restAngleDeg);              // itici geri çekildi
    expect(world.beltSpeed).toBe(BELT.nominalSpeed);
    expect(line.state).toBe(STATES.BOS);
  });

  it('HATALI kararında itici çalışmaz, bant devam eder ve ürün istasyondan ayrılır', () => {
    const { sim, world, line, put, routed } = makeLine({ accuracy: 1 });
    line.start(); put(true);
    let pushed = false;
    for (let t = 0; t < 10; t += DT) { sim.step(DT); if (world.pusher !== PUSHER.restAngleDeg) pushed = true; }
    expect(pushed).toBe(false);
    expect(world.pocket).toBeNull();
    expect(routed().map((e) => [e.hedef, e.sonuc])).toEqual([['bozuk_kutu', 'HATALI']]);
    expect(world.belt[0].x).toBeGreaterThan(IR.x + PRODUCT.size[0]);
  });

  it('karar gelmezse ESP32 zaman aşımıyla bandı yeniden başlatır (ürün bozuk kutusuna)', () => {
    const { sim, world, line, put, routed, events } = makeLine({ vision: silentVision });
    line.start(); put(false);
    run(sim, 4);
    expect(world.beltSpeed).toBe(0);
    const stopped = events.find((e) => e.olay === 'bant_durdu').t;
    run(sim, FIRMWARE.decisionTimeout + 2);
    const r = routed();
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ hedef: 'bozuk_kutu', neden: 'zaman_asimi' });
    expect(r[0].t - stopped).toBeGreaterThanOrEqual(FIRMWARE.decisionTimeout);
    expect(world.pocket).toBeNull();
    expect(line.counters.zaman_asimi).toBe(1);
    expect(line.state).toBe(STATES.BOS);
  });

  it('geç gelen karar uygulanmaz (ürün istasyondan ayrıldıktan sonra)', () => {
    const { sim, bus, world, line, put } = makeLine({ vision: silentVision });
    line.start(); put(false);
    run(sim, 4 + FIRMWARE.decisionTimeout + 0.5);
    bus.publish('fabrika/konveyor/karar', { sonuc: 'OK', guven: 0.9, urun_id: 1 });
    run(sim, 3);
    expect(world.pocket).toBeNull();
  });

  it('cep doluyken ürün itilmez; kol cebi boşaltınca itilir', () => {
    const { sim, world, line, put, routed } = makeLine({ accuracy: 1 });
    world.pocket = { id: 99 };
    line.start(); put(false);
    run(sim, 8);
    expect(world.belt).toHaveLength(1);                         // istasyonda bekliyor
    expect(world.beltSpeed).toBe(0);
    expect(world.pusher).toBe(PUSHER.restAngleDeg);
    world.pocket = null;                                          // kol aldı
    run(sim, 3);
    expect(world.pocket?.id).toBe(1);
    expect(routed().map((e) => e.hedef)).toEqual(['cep']);
  });

  it('IR gürültüsü (debounce) kısa sinyalde tetiklemez', () => {
    const { sim, fw, events } = makeLine();
    let blocked = false;
    fw.hw.irBlocked = () => blocked;
    run(sim, 0.1);
    blocked = true; run(sim, (IR.debounceMs / 1000) / 2); blocked = false;
    run(sim, 0.2);
    expect(events.find((e) => e.olay === 'urun_geldi')).toBeUndefined();
  });

  it('YOLO kararı fabrika/konveyor/karar konusuna sonuç ve güven skoruyla yayınlanır', () => {
    const { sim, line, decisions, put, world } = makeLine({ accuracy: 1 });
    line.start();
    for (let i = 0; i < 4; i++) {
      put(i % 2 === 1);
      run(sim, 9);
      world.pocket = null;                                        // kol cebi boşalttı
    }
    expect(decisions.map((d) => d.sonuc)).toEqual(['OK', 'HATALI', 'OK', 'HATALI']);
    decisions.forEach((d) => {
      expect(d.guven).toBeGreaterThanOrEqual(INSPECTION.confidence.correct[0]);
      expect(d.guven).toBeLessThanOrEqual(INSPECTION.confidence.correct[1]);
      expect(d.urun_id).toBeTruthy();
    });
  });

  it('düşük doğrulukta bir kısım ürün yanlış sınıflanır ve güveni düşük olur', () => {
    const { sim, line, decisions, put, world } = makeLine({ accuracy: 0.6 });
    line.start();
    for (let i = 0; i < 30; i++) { put(i % 2 === 1); run(sim, 9); world.pocket = null; }
    expect(decisions.length).toBe(30);
    expect(line.counters.yanlis).toBeGreaterThan(0);
    expect(line.counters.yanlis).toBeLessThan(decisions.length);
    expect(line.counters.ok + line.counters.hatali).toBe(line.counters.denetlenen);
    const lowConf = decisions.filter((d) => d.guven < INSPECTION.confidence.correct[0]);
    expect(lowConf.length).toBe(line.counters.yanlis);
  });

  it('kamera noktasında ürün yoksa yeniden dener, sonunda güvenli tarafa (HATALI) karar verir', () => {
    const { sim } = makeLine();
    const vision = new YoloMock({ sim, camera: { snapshot: () => null } });
    let res = null;
    vision.inspect((r) => { res = r; });
    run(sim, 3);
    expect(res).toEqual({ sonuc: INSPECTION.labels.bad, guven: 0, urun_id: null, gercek: null });
  });

  it('durdur komutu hattı kapatır', () => {
    const { sim, line, world, put } = makeLine();
    line.start(); put();
    run(sim, 1);
    line.stop();
    run(sim, 1);
    expect(line.state).toBe(STATES.DURDU);
    expect(world.beltSpeed).toBe(0);
  });
});
