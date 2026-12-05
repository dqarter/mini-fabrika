import { BINS, CONVEYOR, DEFECT_BOX, GOOD_BIN, INSPECTION, IR, OPERATOR, PRODUCT } from '../config.js';

// Ürünlerin yaşam döngüsü (fizik tarafı): operatörün banda koyması, kutulara girişin sayımı, boşaltma.
// three import etmez; görsel katman onSpawn/onRemove ile bağlanır. Headless test edilebilir.
// isRunning(): hat çalışıyor mu (operatör yalnızca çalışan hatta ürün koyar)
export function createProductFlow({ physics, sim, isRunning = () => false, onSpawn = () => {}, onRemove = () => {} }) {
  const items = new Map();               // fizik kaydı -> bilgi
  const stats = { ok: 0, hatali: 0 };    // sağlam haznesine / bozuk kutusuna giren ürün sayısı
  const wrongBin = { count: 0 };         // gerçek durumu ile farklı kutuya giren ürünler
  let nextId = 1, defectRate = INSPECTION.defectRate, lastSpawn = -Infinity;
  const operator = { auto: true };

  // defective verilmezse hatalı oranına göre rastgele belirlenir (üretimdeki gerçek durum)
  function spawn(x, y, z, { defective, yaw = 0 } = {}) {
    const bad = defective ?? sim.rng() < defectRate;
    const rec = physics.addProduct(x, y, z, { yaw });
    const info = { id: nextId++, defective: bad, bin: null, binSince: 0 };
    items.set(rec, info);
    onSpawn(rec, info);
    lastSpawn = sim.time;
    return rec;
  }

  function remove(rec) {
    const info = items.get(rec);
    if (!info) return;
    items.delete(rec);
    physics.removeProduct(rec);
    onRemove(rec, info);
  }

  // Bant başından istasyona kadar ürün var mı (operatör bir sonrakini koymadan bekler)
  const upstreamBusy = () => [...items.keys()].some((rec) => {
    const t = rec.body.translation();
    return t.x < OPERATOR.clearAfterX && t.z > CONVEYOR.beltZ[0] && t.z < CONVEYOR.beltZ[1] && t.y > CONVEYOR.beltTopY;
  });

  // Operatör ürünü bant başına koyar
  function place(opts) {
    return spawn(OPERATOR.spawnX, CONVEYOR.productY + OPERATOR.dropHeight, CONVEYOR.lineZ, opts);
  }

  // Hangi kutunun içinde (üst kenarın altında) ise adı
  function binOf(t) {
    const inside = (b) => t.x > b.x[0] && t.x < b.x[1] && t.z > b.z[0] && t.z < b.z[1] && t.y < b.y[1];
    if (inside(GOOD_BIN)) return 'ok';
    if (inside(DEFECT_BOX)) return 'hatali';
    return null;
  }

  return {
    spawn, place, remove, items, stats, wrongBin, operator,
    setDefectRate(r) { defectRate = Math.min(1, Math.max(0, r)); },
    get defectRate() { return defectRate; },
    // Kamera noktasındaki ürün (yoksa null): sahte YOLOv8'in "gördüğü" kare
    snapshot() {
      let best = null, bestD = INSPECTION.snapshotRadius;
      for (const [rec, info] of items) {
        const t = rec.body.translation();
        const d = Math.hypot(t.x - IR.x, t.z - CONVEYOR.lineZ);
        if (d < bestD && t.y < CONVEYOR.beltTopY + PRODUCT.size[1]) { best = { id: info.id, defective: info.defective, rec }; bestD = d; }
      }
      return best;
    },
    update() {
      if (operator.auto && isRunning() && sim.time - lastSpawn >= OPERATOR.interval && !upstreamBusy()) place();
      for (const [rec, info] of [...items]) {
        if (rec.held) continue;
        const t = rec.body.translation();
        if (t.y < -5) { remove(rec); continue; }                // sahneden düştü
        const bin = binOf(t);
        if (bin && !info.bin) {                                 // kutuya ilk giriş
          info.bin = bin; info.binSince = sim.time;
          stats[bin]++;
          if ((bin === 'hatali') !== info.defective) wrongBin.count++;
        }
        if (info.bin && sim.time - info.binSince > BINS.emptyAfter) remove(rec);   // operatör kutuyu boşaltır
      }
    },
  };
}
