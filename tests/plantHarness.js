import { ARM_A, ARM_B, BUFFER_ZONE, GATES, PUSHER, TIMING } from '../src/config.js';
import { crankSliderX } from '../src/core/actuators.js';
import { armSegments } from '../src/core/armKinematics.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim } from '../src/core/sim.js';
import { StorageController } from '../src/core/storage.js';
import { LineController } from '../src/core/stateMachine.js';
import { Esp32Depo } from '../src/mock/esp32Depo.js';
import { Esp32Line } from '../src/mock/esp32Line.js';
import { YoloMock } from '../src/mock/yolo.js';
import { createArmPlant } from '../src/scene/armPlant.js';
import { createPhysics } from '../src/scene/physics.js';
import { createProductFlow } from '../src/scene/productFlow.js';

// Tüm tesis (görsel yok): besleme -> bant -> IR -> YOLO -> ayırma -> OK kutusu -> Kol A -> tampon -> Kol B -> raf.
// Testler ve doğrulama komutları bunu kullanır. main.js ile aynı bağlantı ve adım sırası.
export async function buildFullPlant({ seed = 9, defectRate = 0.3, accuracy = 1 } = {}) {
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
  physics.setGates(0, 0, true);
  const fw = new Esp32Line({ sim, bus, hw });
  const vision = new YoloMock({ sim, camera: { snapshot: () => flow.snapshot() } });
  vision.accuracy = accuracy;
  const line = new LineController({ sim, bus, vision });
  const storage = new StorageController({ sim, bus });
  line.feedGate = () => storage.canFeed();
  const plants = { A: createArmPlant({ spec: ARM_A, physics }), B: createArmPlant({ spec: ARM_B, physics }) };
  const depo = new Esp32Depo({
    sim, bus,
    hw: {
      setArm: (id, q) => { plants[id].setAngles(q); plants[id].setGrip(q.grip); },
      gripHalf: (id) => plants[id].gripHalf(),
      bufferOccupied: () => physics.bufferOccupied(),
    },
  });
  sim.addSystem((dt) => fw.step(dt));
  sim.addSystem((dt) => depo.step(dt));

  const events = [];
  bus.subscribe('fabrika/#', (p, topic) => events.push({ t: sim.time, topic, ...p }));

  // Ölçümler. Bölge kontrolü çalışan uçları (ön kol ve tutucu: segment 1 ve 2) sayar; üst kol kolun kendi tabanı
  // yakınında kalır. minArmDistance: iki kolun bağlantı noktaları arasındaki en kısa mesafe (gerçek çarpışma payı).
  const metrics = { zoneOverlapSamples: 0, zoneSamples: 0, maxTray: 0, minArmDistance: Infinity };
  const samplePoints = (spec, q, segs = [0, 1, 2]) => armSegments(spec, q).flatMap(([a, b], si) => (segs.includes(si)
    ? Array.from({ length: 13 }, (_, i) => { const u = i / 12; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }; })
    : []));
  const inZone = (spec, q) => samplePoints(spec, q, [1, 2]).some((p) => p.x > BUFFER_ZONE.x[0] && p.x < BUFFER_ZONE.x[1]
    && p.z > BUFFER_ZONE.z[0] && p.z < BUFFER_ZONE.z[1] && p.y > BUFFER_ZONE.y[0] && p.y < BUFFER_ZONE.y[1]);
  const armGap = (qa, qb) => {
    const pa = samplePoints(ARM_A, qa), pb = samplePoints(ARM_B, qb);
    let best = Infinity;
    for (const a of pa) for (const b of pb) best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
    return best;
  };
  const ob = GATES.okBox;
  // OK çıkış bandındaki (Kol A'nın tutmadığı) ürün sayısı
  const trayCount = () => [...flow.items.keys()].filter((r) => {
    const t = r.body.translation();
    return !r.held && t.x > GATES.outConveyor.x[0] + 2 && t.x < ob.x[1] && t.z > ob.z[0] && t.z < ob.z[1] && t.y < 6;
  }).length;

  let i = 0;
  function run(seconds) {
    const n = Math.round(seconds / TIMING.fixedStep);
    for (let k = 0; k < n; k++, i++) {
      sim.step(TIMING.fixedStep);
      plants.A.step(); plants.B.step();
      physics.step(TIMING.fixedStep);
      flow.update(TIMING.fixedStep);
      if (i % 12 === 0) {                                   // 0.1 sn
        metrics.zoneSamples++;
        if (inZone(ARM_A, depo.arms.A.q) && inZone(ARM_B, depo.arms.B.q)) metrics.zoneOverlapSamples++;
        metrics.maxTray = Math.max(metrics.maxTray, trayCount());
        metrics.minArmDistance = Math.min(metrics.minArmDistance, armGap(depo.arms.A.q, depo.arms.B.q));
      }
    }
  }
  return { sim, bus, physics, flow, fw, line, storage, plants, depo, events, metrics, run };
}
