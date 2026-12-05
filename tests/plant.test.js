import { beforeAll, describe, expect, it } from 'vitest';
import { DEFECT_BOX, GOOD_BIN, IR, PRODUCT } from '../src/config.js';
import { buildPlant } from './plantHarness.js';

// Kompakt tesis, gerçek fizik, IK ve servo hızlarıyla (görsel yok). Sınıflama doğruluğu %100 (hata kaynağı model olmasın).
const inside = (t, b) => t.x > b.x[0] && t.x < b.x[1] && t.z > b.z[0] && t.z < b.z[1] && t.y < b.y[1];

describe('Kompakt tesis: karışık üretim', () => {
  let w;
  const centering = [];
  beforeAll(async () => {
    w = await buildPlant({ seed: 9, defectRate: 0.3, accuracy: 1 });
    // Bant durduğunda istasyondaki ürünün ışına göre konumu
    w.bus.subscribe('fabrika/konveyor/durum', ({ olay }) => {
      if (olay !== 'bant_durdu') return;
      for (const rec of w.flow.items.keys()) {
        const t = rec.body.translation();
        if (Math.abs(t.x - IR.x) < PRODUCT.size[0]) centering.push(t.x - IR.x);
      }
    });
    w.line.start();
    w.run(120);
  }, 120000);

  it('OK ürünler cebe, oradan kol ile sağlam haznesine; hatalılar bozuk kutusuna. Yanlış kutu yok', () => {
    const c = w.line.counters;
    expect(c.ok).toBeGreaterThan(10);
    expect(c.hatali).toBeGreaterThan(2);
    expect(w.flow.wrongBin.count).toBe(0);
    expect(w.flow.stats.ok).toBeGreaterThanOrEqual(c.cep - 1);        // biri yolda olabilir
    expect(w.flow.stats.hatali).toBeGreaterThanOrEqual(c.bozuk - 1);
    expect(c.zaman_asimi).toBe(0);
  });

  it('kol her cep ürününü taşır, arıza olmaz', () => {
    expect(w.armCtrl.fault).toBeNull();
    expect(w.armCtrl.carried).toBeGreaterThanOrEqual(w.line.counters.cep - 1);
    expect(w.events.some((e) => e.durum === 'hata')).toBe(false);
  });

  it('bant ürünü IR noktasında ortalar (±0.4 cm)', () => {
    expect(centering.length).toBeGreaterThan(10);
    centering.forEach((d) => expect(Math.abs(d)).toBeLessThan(0.4));
  });

  it('kutudaki ürünler kutunun içinde ve yatay durur (üst üste yığılmaz)', () => {
    for (const [rec, info] of w.flow.items) {
      if (!info.bin) continue;
      const t = rec.body.translation();
      expect(inside(t, info.bin === 'ok' ? GOOD_BIN : DEFECT_BOX)).toBe(true);
      if (info.bin === 'ok') expect(t.y).toBeLessThan(GOOD_BIN.wall + PRODUCT.size[1]);
    }
  });

  it('kol cepteki ürünü hazneye bırakırken ürün yön değiştirmez (yatay kalır)', () => {
    const tilted = [...w.flow.items.keys()].filter((rec) => {
      const q = rec.body.rotation();
      return Math.hypot(q.x, q.z) > Math.sin((10 * Math.PI) / 360);   // 10 dereceden fazla eğik
    });
    expect(tilted.filter((r) => w.flow.items.get(r).bin === 'ok')).toHaveLength(0);
  });
});

describe('Kompakt tesis: model yanıt vermiyor', () => {
  it('zaman aşımıyla bütün ürünler bozuk kutusuna gider, cep boş kalır', async () => {
    const p = await buildPlant({ seed: 2, defectRate: 0, vision: { inspect() {} } });
    p.line.start();
    p.run(40);
    expect(p.line.counters.zaman_asimi).toBeGreaterThanOrEqual(2);
    expect(p.line.counters.cep).toBe(0);
    expect(p.flow.stats.ok).toBe(0);
    expect(p.flow.stats.hatali).toBeGreaterThanOrEqual(2);
    expect(p.physics.pocketOccupied()).toBe(false);
    const stops = p.events.filter((e) => e.olay === 'urun_yonlendirildi');
    stops.forEach((e) => expect(e.neden).toBe('zaman_asimi'));
  }, 60000);
});
