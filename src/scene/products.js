import { CONVEYOR, FEED, INSPECTION, IR, LINE, PRODUCT } from '../config.js';
import { createProduct } from './product.js';

// Fizik gövdeleri ile görsel ürün modellerini eşler; magazini doldurur, sonu gelen/düşen ürünü kaldırır.
export function createProductManager({ scene, M, physics, sim }) {
  const items = new Map();     // fizik kaydı -> { mesh, endSince }
  const mg = FEED.magazine;
  let refillClock = 0;
  let nextId = 1;
  let defectRate = INSPECTION.defectRate;

  // defective verilmezse hatalı oranına göre rastgele belirlenir (üretimdeki gerçek durum)
  function spawn(x, y, z, { defective, yaw = 0 } = {}) {
    const bad = defective ?? sim.rng() < defectRate;
    const rec = physics.addProduct(x, y, z, { yaw });
    const mesh = createProduct(M, { defective: bad });
    scene.add(mesh);
    items.set(rec, { mesh, endSince: null, defective: bad, id: nextId++ });
    return rec;
  }

  function remove(rec) {
    const it = items.get(rec);
    if (!it) return;
    scene.remove(it.mesh);
    items.delete(rec);
    physics.removeProduct(rec);
  }

  const inTower = (t) => t.x > mg.x[0] && t.x < mg.x[1] && t.z > mg.z[0] && t.z < mg.z[1] && t.y > mg.floorY;

  // Başlangıçta magazin dolu
  for (let i = 0; i < mg.stackCount; i++)
    spawn(mg.column.x, mg.floorY + PRODUCT.size[1] / 2 + i * (PRODUCT.size[1] + mg.stackGap), mg.column.z);

  function refill() {
    let count = 0, tallest = 0;
    for (const rec of items.keys()) {
      const t = rec.body.translation();
      if (inTower(t)) { count++; tallest = Math.max(tallest, t.y); }
    }
    if (count < mg.stackCount && tallest < mg.refill.spawnY - PRODUCT.size[1] * 1.5)
      spawn(mg.column.x, mg.refill.spawnY, mg.column.z);
  }

  const beamX = (IR.x[0] + IR.x[1]) / 2;
  return {
    spawn,
    remove,
    items,
    setDefectRate(r) { defectRate = Math.min(1, Math.max(0, r)); },
    get defectRate() { return defectRate; },
    // Kamera noktasındaki ürün (yoksa null): sahte YOLOv8'in "gördüğü" kare
    snapshot() {
      let best = null, bestD = INSPECTION.snapshotRadius;
      for (const [rec, it] of items) {
        const t = rec.body.translation();
        const d = Math.hypot(t.x - beamX, t.z - CONVEYOR.lineZ);
        if (d < bestD && t.y < CONVEYOR.beltTopY + PRODUCT.size[1]) { best = { id: it.id, defective: it.defective, rec }; bestD = d; }
      }
      return best;
    },
    update(dt) {
      refillClock += dt;
      if (refillClock >= mg.refill.interval) { refillClock = 0; refill(); }
      for (const [rec, it] of [...items]) {
        const t = rec.body.translation(), q = rec.body.rotation();
        it.mesh.position.set(t.x, t.y, t.z);
        it.mesh.quaternion.set(q.x, q.y, q.z, q.w);
        if (t.y < -5) { remove(rec); continue; }
        // Bant sonuna ulaşan ürünü (geçici) belirli süre sonra al
        if (t.x > CONVEYOR.x[1] - PRODUCT.size[0] * 1.2) {
          it.endSince ??= sim.time;
          if (sim.time - it.endSince > LINE.removeAfter) remove(rec);
        }
      }
    },
  };
}
