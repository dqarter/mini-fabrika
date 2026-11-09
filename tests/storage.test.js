import { describe, expect, it } from 'vitest';
import { STORAGE_CTRL } from '../src/config.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim } from '../src/core/sim.js';
import { StorageController } from '../src/core/storage.js';

// Depo denetleyicisi: ESP32'ler yerine olayları elle yayınlayıp kuralları sınar.
const DT = 1 / 120;
function setup() {
  const sim = new Sim({ seed: 2 });
  const bus = new EventBus(sim);
  const storage = new StorageController({ sim, bus });
  const cmds = [], alarms = [];
  bus.subscribe('fabrika/depo/komut', (p) => cmds.push({ kol: p.kol, hedef: p.hedef }));
  bus.subscribe('fabrika/depo/durum', (p) => { if (p.kaynak === 'pc') alarms.push(p); });
  const run = (s) => { for (let t = 0; t < s; t += DT) sim.step(DT); };
  const esp = (topic, payload) => bus.publish(topic, { kaynak: 'esp32-2', ...payload });
  // OK ürün çıkış bandına ulaştı (ESP32 #1 bildirir), yerleşme süresi geçsin
  const okArrives = (id) => {
    bus.publish('fabrika/konveyor/karar', { sonuc: 'OK', urun_id: id });
    bus.publish('fabrika/konveyor/durum', { kaynak: 'esp32-1', olay: 'urun_yonlendirildi', hedef: 'ok_kutusu', urun_id: id, sonuc: 'OK' });
    run(STORAGE_CTRL.traySettle + 0.2);
  };
  return { sim, bus, storage, cmds, alarms, run, esp, okArrives };
}

describe('Depo denetleyicisi: handshake', () => {
  it('OK ürün yerleşince Kol A tampona taşır; tampon dolunca Kol B ilk boş hücreye', () => {
    const w = setup();
    w.okArrives(1);
    w.run(0.2);
    expect(w.cmds).toEqual([{ kol: 'A', hedef: 'tampon' }]);
    w.esp('fabrika/tampon/durum', { durum: 'dolu' });
    w.run(0.2);
    expect(w.cmds[1]).toEqual({ kol: 'B', hedef: 'A1' });
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'tamam' });
    w.esp('fabrika/tampon/durum', { durum: 'bos' });
    w.esp('fabrika/depo/durum', { kol: 'B', durum: 'tamam', hedef: 'A1' });
    expect(w.storage.racks.A1).toBe(1);
    expect(w.storage.stored).toBe(1);
  });

  it('tampon ürünle ayrılıdır: Kol B alıp tampon "boş" diyene kadar Kol A ikinci ürünü getirmez', () => {
    const w = setup();
    w.okArrives(1); w.run(0.2);
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'tamam' });      // A tamponu doldurdu ama sensör henüz "dolu" demedi
    w.okArrives(2); w.run(0.2);
    expect(w.cmds.filter((c) => c.kol === 'A').length).toBe(1);     // ikinci A komutu yok: tampon ayrılı
    w.esp('fabrika/tampon/durum', { durum: 'dolu' });
    w.run(0.2);
    expect(w.cmds.filter((c) => c.kol === 'A').length).toBe(1);     // tampon dolu iken de yok
    w.esp('fabrika/tampon/durum', { durum: 'bos' });                // B aldı
    w.run(0.2);
    expect(w.cmds.filter((c) => c.kol === 'A').length).toBe(2);     // şimdi ikinci ürün
  });

  it('Kol B meşgulken ikinci B komutu verilmez; hücreler sırayla dolar', () => {
    const w = setup();
    w.okArrives(1); w.run(0.2);
    w.esp('fabrika/tampon/durum', { durum: 'dolu' }); w.run(0.2);
    const bCount = () => w.cmds.filter((c) => c.kol === 'B').length;
    expect(bCount()).toBe(1);
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'tamam' });
    w.esp('fabrika/tampon/durum', { durum: 'bos' });
    w.okArrives(2); w.run(0.2);
    w.esp('fabrika/tampon/durum', { durum: 'dolu' }); w.run(0.2);
    expect(bCount()).toBe(1);                                       // B hâlâ meşgul (ilk görev bitmedi)
    w.esp('fabrika/depo/durum', { kol: 'B', durum: 'tamam', hedef: 'A1' });
    w.run(0.2);
    expect(w.cmds.filter((c) => c.kol === 'B').map((c) => c.hedef)).toEqual(['A1', 'A2']);
  });

  it('besleme kapısı: OK ürün Kol A alana kadar kapalı, alınınca açılır', () => {
    const w = setup();
    expect(w.storage.canFeed()).toBe(true);
    w.bus.publish('fabrika/konveyor/karar', { sonuc: 'OK', urun_id: 1 });
    expect(w.storage.canFeed()).toBe(false);                        // OK karar verildi, çıkış bandına gidiyor
    w.bus.publish('fabrika/konveyor/durum', { kaynak: 'esp32-1', olay: 'urun_yonlendirildi', hedef: 'ok_kutusu', urun_id: 1, sonuc: 'OK' });
    w.run(STORAGE_CTRL.traySettle + 0.4);                           // ürün yerleşti, Kol A komutlandı
    expect(w.storage.canFeed()).toBe(false);                        // Kol A henüz almadı
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'mesgul', asama: 'alindi' });
    expect(w.storage.canFeed()).toBe(true);
  });

  it('hatalı karar besleme kapısını kapatmaz', () => {
    const w = setup();
    w.bus.publish('fabrika/konveyor/karar', { sonuc: 'HATALI', urun_id: 1 });
    expect(w.storage.canFeed()).toBe(true);
  });

  it('depo dolunca besleme durur ve "depo_dolu" bildirilir', () => {
    const w = setup();
    const n = w.storage.cellOrder.length;
    for (let i = 1; i <= n; i++) {
      w.okArrives(i); w.run(0.2);
      w.esp('fabrika/depo/durum', { kol: 'A', durum: 'mesgul', asama: 'alindi' });
      w.esp('fabrika/tampon/durum', { durum: 'dolu' }); w.run(0.2);
      w.esp('fabrika/depo/durum', { kol: 'A', durum: 'tamam' });
      const cell = w.cmds.filter((c) => c.kol === 'B').at(-1).hedef;
      w.esp('fabrika/tampon/durum', { durum: 'bos' });
      w.esp('fabrika/depo/durum', { kol: 'B', durum: 'tamam', hedef: cell }); w.run(0.2);
    }
    expect(w.storage.stored).toBe(n);
    expect(new Set(w.cmds.filter((c) => c.kol === 'B').map((c) => c.hedef)).size).toBe(n);   // hücre tekrarı yok
    expect(w.storage.canFeed()).toBe(false);
    expect(w.alarms.some((a) => a.olay === 'depo_dolu')).toBe(true);
  });
});

describe('Depo denetleyicisi: hata yönetimi', () => {
  it('tutulamadı hatasında aynı görevi yeniden dener, sonunda kalıcı arıza bildirir', () => {
    const w = setup();
    w.okArrives(1); w.run(0.2);
    const aCmds = () => w.cmds.filter((c) => c.kol === 'A').length;
    expect(aCmds()).toBe(1);
    for (let k = 0; k < STORAGE_CTRL.retries; k++) {
      w.esp('fabrika/depo/durum', { kol: 'A', durum: 'hata', neden: 'tutulamadi' });
      w.run(STORAGE_CTRL.retryDelay + 0.3);
      expect(aCmds()).toBe(2 + k);                                  // her hatadan sonra yeniden komut
    }
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'hata', neden: 'tutulamadi' });
    w.run(STORAGE_CTRL.retryDelay + 0.3);
    expect(aCmds()).toBe(1 + STORAGE_CTRL.retries);                 // yeniden deneme hakkı bitti
    expect(w.storage.fault?.kol).toBe('A');
    expect(w.alarms.some((a) => a.olay === 'depo_ariza')).toBe(true);
    expect(w.storage.canFeed()).toBe(false);                        // arızada besleme durur
  });

  it('başarılı görev yeniden deneme sayacını sıfırlar', () => {
    const w = setup();
    w.okArrives(1); w.run(0.2);
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'hata', neden: 'tutulamadi' });
    w.run(STORAGE_CTRL.retryDelay + 0.3);
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'tamam' });
    expect(w.storage.arms.A.retries).toBe(0);
  });

  it('meşgul reddi arıza sayılmaz', () => {
    const w = setup();
    w.okArrives(1); w.run(0.2);
    w.esp('fabrika/depo/durum', { kol: 'A', durum: 'hata', neden: 'mesgul' });
    expect(w.storage.fault).toBeNull();
  });
});
