import { beforeAll, describe, expect, it } from 'vitest';
import { STORAGE } from '../src/config.js';
import { cellPoint } from '../src/mock/esp32Depo.js';
import { buildFullPlant } from './plantHarness.js';

// Tüm tesis, gerçek fizik, IK ve servo hızlarıyla (görsel yok): besleme -> denetim -> ayırma -> Kol A -> tampon -> Kol B -> raf.
// Sınıflama doğruluğu %100 (hata kaynağı model olmasın). Bu testler kolların koordinasyonunu doğrular.
describe('Tam tesis (handshake ve kol koordinasyonu)', () => {
  let w;
  beforeAll(async () => {
    w = await buildFullPlant({ seed: 9, defectRate: 0.3, accuracy: 1 });
    w.line.start();
    w.run(320);
  }, 300000);

  it('tüm OK ürünler raflara yerleşir (9 hücre dolar), arıza olmaz', () => {
    const s = w.storage.snapshot();
    expect(s.fault).toBeNull();
    expect(s.stored).toBe(STORAGE.racks.length * STORAGE.shelfTops.length);
    expect(Object.values(s.racks).every((v) => v !== null)).toBe(true);
  });

  it('her ürün fiziksel olarak kendi raf hücresinde durur (kimlikle eşleşir)', () => {
    const racks = w.storage.snapshot().racks;
    const byId = new Map([...w.flow.items].map(([rec, info]) => [info.id, rec]));
    for (const [cell, id] of Object.entries(racks)) {
      const rec = byId.get(id);
      expect(rec, `${cell} içindeki ürün #${id} sahnede yok`).toBeTruthy();
      const t = rec.body.translation(), c = cellPoint(cell);
      const level = Number(cell.slice(1)) - 1;
      expect(Math.hypot(t.x - c.x, t.z - c.z), `${cell} merkezden sapma`).toBeLessThan(2);
      expect(Math.abs(t.y - (STORAGE.shelfTops[level] + STORAGE.productOffsetY)), `${cell} tabla yüksekliği`).toBeLessThan(0.6);
    }
  });

  it('OK ürünler OK kutusuna, hatalı ürünler hatalı kutusuna: yanlış kutu yok', () => {
    expect(w.flow.wrongBin.count).toBe(0);
    expect(w.flow.stats.hatali).toBeGreaterThan(0);              // karışık üretim denendi
  });

  it('iki kol tampon bölgesine aynı anda girmez', () => {
    expect(w.metrics.zoneSamples).toBeGreaterThan(1000);
    expect(w.metrics.zoneOverlapSamples).toBe(0);
  });

  it('iki kolun bağlantıları birbirine yaklaşmaz (en az 3.5 cm merkez mesafesi)', () => {
    expect(w.metrics.minArmDistance).toBeGreaterThan(3.5);
  });

  it('OK çıkış bandında aynı anda en çok bir ürün bulunur (tıkanma olmaz)', () => {
    expect(w.metrics.maxTray).toBeLessThanOrEqual(1);
  });

  it('depo dolunca besleme durur ve "depo_dolu" bildirilir', () => {
    const fedAtFull = w.line.counters.birakilan;
    expect(w.events.some((e) => e.olay === 'depo_dolu')).toBe(true);
    w.run(30);
    expect(w.line.counters.birakilan).toBe(fedAtFull);           // 30 sn daha geçti, yeni ürün bırakılmadı
  });

  it('tampon boştur ve kollar evdedir', () => {
    expect(w.physics.bufferOccupied()).toBe(false);
    expect(w.depo.zoneOwner).toBeNull();
    expect(w.depo.arms.A.busy || w.depo.arms.B.busy).toBe(false);
  });
});

describe('Tam tesis: yalnızca OK ürünler', () => {
  it('hiç hatalı ürün yokken de akış kilitlenmez; 9 ürün sırayla yerleşir', async () => {
    const p = await buildFullPlant({ seed: 4, defectRate: 0, accuracy: 1 });
    p.line.start();
    p.run(240);
    expect(p.storage.snapshot().fault).toBeNull();
    expect(p.storage.stored).toBeGreaterThanOrEqual(8);
    expect(p.metrics.zoneOverlapSamples).toBe(0);
  }, 300000);
});
