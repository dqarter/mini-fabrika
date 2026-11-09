import { BINS, CONVEYOR, FEED, GATES, INSPECTION, IR, PRODUCT } from '../config.js';

// Ürünlerin yaşam döngüsü (fizik tarafı): üretim, magazin doldurma, kutulara girişin sayımı, boşaltma.
// three import etmez; görsel katman onSpawn/onRemove ile bağlanır. Headless test edilebilir.
export function createProductFlow({ physics, sim, onSpawn = () => {}, onRemove = () => {} }) {
  const items = new Map();     // fizik kaydı -> bilgi
  const mg = FEED.magazine;
  const stats = { ok: 0, hatali: 0 };    // kutuya giren ürün sayısı (gerçek durum)
  const wrongBin = { count: 0 };         // gerçek durumu ile farklı kutuya giren ürünler
  let refillClock = 0, nextId = 1, defectRate = INSPECTION.defectRate;

  // defective verilmezse hatalı oranına göre rastgele belirlenir (üretimdeki gerçek durum)
  function spawn(x, y, z, { defective, yaw = 0 } = {}) {
    const bad = defective ?? sim.rng() < defectRate;
    const rec = physics.addProduct(x, y, z, { yaw });
    const info = { id: nextId++, defective: bad, bin: null, binSince: 0 };
    items.set(rec, info);
    onSpawn(rec, info);
    return rec;
  }

  function remove(rec) {
    const info = items.get(rec);
    if (!info) return;
    items.delete(rec);
    physics.removeProduct(rec);
    onRemove(rec, info);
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

  // Hangi kutunun içinde (üst kenarın altında) ise adı
  function binOf(t) {
    const topY = GATES.okBox.y[1] - 0.2;
    const inside = (b) => t.x > b.x[0] && t.x < b.x[1] && t.z > b.z[0] && t.z < b.z[1] && t.y < topY;
    if (inside(GATES.okBox)) return 'ok';
    if (inside(GATES.badBox)) return 'hatali';
    return null;
  }

  const beamX = (IR.x[0] + IR.x[1]) / 2;
  return {
    spawn, remove, items, stats, wrongBin,
    setDefectRate(r) { defectRate = Math.min(1, Math.max(0, r)); },
    get defectRate() { return defectRate; },
    // Kamera noktasındaki ürün (yoksa null): sahte YOLOv8'in "gördüğü" kare
    snapshot() {
      let best = null, bestD = INSPECTION.snapshotRadius;
      for (const [rec, info] of items) {
        const t = rec.body.translation();
        const d = Math.hypot(t.x - beamX, t.z - CONVEYOR.lineZ);
        if (d < bestD && t.y < CONVEYOR.beltTopY + PRODUCT.size[1]) { best = { id: info.id, defective: info.defective, rec }; bestD = d; }
      }
      return best;
    },
    update(dt) {
      refillClock += dt;
      if (refillClock >= mg.refill.interval) { refillClock = 0; refill(); }
      for (const [rec, info] of [...items]) {
        const t = rec.body.translation();
        if (t.y < -5 || t.x > 40) { remove(rec); continue; }
        const bin = binOf(t);
        if (bin && !info.bin) {                       // kutuya ilk giriş
          info.bin = bin; info.binSince = sim.time;
          stats[bin]++;
          if ((bin === 'hatali') !== info.defective) wrongBin.count++;
        }
        // Operatör kutuyu boşaltır: yalnızca ürün hâlâ kutunun içindeyse (Kol A aldıysa dokunulmaz)
        if (info.bin && bin === info.bin) {
          const wait = info.bin === 'ok' ? BINS.okEmptyAfter : BINS.badEmptyAfter;
          if (sim.time - info.binSince > wait) remove(rec);
        }
      }
    },
  };
}
