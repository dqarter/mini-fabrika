import { CONVEYOR, FEED, LINE, PRODUCT } from '../config.js';
import { createProduct } from './product.js';

// Fizik gövdeleri ile görsel ürün modellerini eşler; magazini doldurur, sonu gelen/düşen ürünü kaldırır.
export function createProductManager({ scene, M, physics, sim }) {
  const items = new Map();     // fizik kaydı -> { mesh, endSince }
  const mg = FEED.magazine;
  let refillClock = 0;

  function spawn(x, y, z, { defective = false, yaw = 0 } = {}) {
    const rec = physics.addProduct(x, y, z, { yaw });
    const mesh = createProduct(M, { defective });
    scene.add(mesh);
    items.set(rec, { mesh, endSince: null, defective });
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

  return {
    spawn,
    remove,
    items,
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
