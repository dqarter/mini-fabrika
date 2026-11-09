import { describe, expect, it } from 'vitest';
import { BELT, CONVEYOR, IR, LINE, PRODUCT, PUSHER } from '../src/config.js';
import { BeltMotor, Servo, crankSliderX } from '../src/core/actuators.js';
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
  it('krank-kayar kızak itme açısında ileri, dinlenmede geride', () => {
    const cfg = { shaftX: PUSHER.shaft.x, ...PUSHER.crank };
    const rest = crankSliderX(PUSHER.restAngleDeg, cfg);
    const push = crankSliderX(PUSHER.pushAngleDeg, cfg);
    expect(push - rest).toBeGreaterThan(PRODUCT.size[0] + 2);   // ürünü bant başına taşıyacak kadar kurs
  });
});

// Basit 1B bant: fiziksiz referans model (donanım + durum makinesi testi için)
function makeLine() {
  const sim = new Sim({ seed: 3 });
  const bus = new EventBus(sim);
  const world = { beltSpeed: 0, pusher: PUSHER.restAngleDeg, products: [] };
  const beamX = (IR.x[0] + IR.x[1]) / 2;
  const half = PRODUCT.size[0] / 2;
  const hw = {
    irBlocked: () => world.products.some((p) => Math.abs(p.x - beamX) < half),
    setBelt: (v) => { world.beltSpeed = v; },
    setPusherAngle: (a) => { world.pusher = a; },
  };
  const fw = new Esp32Line({ sim, bus, hw });
  const line = new LineController({ sim, bus });
  sim.addSystem((dt) => {
    fw.step(dt);
    world.products.forEach((p) => { if (p.onBelt) p.x += world.beltSpeed * dt; });
  });
  // Ürün bırakma: komut gelince ürünü bant başına koy
  bus.subscribe('fabrika/besleme/komut', ({ komut }) => {
    if (komut === 'birak') world.products.push({ x: CONVEYOR.roller.xs[0] + 1, onBelt: true });
  });
  const events = [];
  bus.subscribe('fabrika/konveyor/durum', (p) => events.push({ t: sim.time, ...p }));
  return { sim, bus, world, fw, line, events, beamX };
}

describe('Hat durum makinesi + sahte ESP32', () => {
  it('ürün IR noktasında ortalanarak durur ve olaylar sırayla gelir', () => {
    const { sim, world, line, events, beamX } = makeLine();
    line.start();
    run(sim, 5);
    const names = events.map((e) => e.olay);
    expect(names).toContain('bant_basladi');
    expect(names.indexOf('urun_geldi')).toBeGreaterThan(-1);
    expect(names.indexOf('bant_durdu')).toBeGreaterThan(names.indexOf('urun_geldi'));
    expect(line.state).toBe(STATES.DENETIM);
    // ürün ışının altında, bant durmuş
    expect(world.beltSpeed).toBe(0);
    expect(Math.abs(world.products[0].x - beamX)).toBeLessThan(0.3);
  });

  it('denetim süresi sonunda bant yeniden başlar, ürün ışını terk edince yeni ürün bırakılır', () => {
    const { sim, line, events, world } = makeLine();
    line.start();
    run(sim, 5 + LINE.inspectionTime + 3);
    const names = events.map((e) => e.olay);
    expect(names).toContain('ir_serbest');
    expect(line.counters.birakilan).toBeGreaterThanOrEqual(2);
    expect(world.products.length).toBeGreaterThanOrEqual(2);
  });

  it('IR gürültüsü (debounce) kısa sinyalde tetiklemez', () => {
    const { sim, fw, events, bus } = makeLine();
    let blocked = false;
    fw.hw.irBlocked = () => blocked;
    run(sim, 0.1);
    blocked = true; run(sim, (IR.debounceMs / 1000) / 2); blocked = false;
    run(sim, 0.2);
    expect(events.find((e) => e.olay === 'urun_geldi')).toBeUndefined();
  });

  it('durdur komutu hattı kapatır', () => {
    const { sim, line, world } = makeLine();
    line.start();
    run(sim, 1);
    line.stop();
    run(sim, 1);
    expect(line.state).toBe(STATES.DURDU);
    expect(world.beltSpeed).toBe(0);
  });
});
