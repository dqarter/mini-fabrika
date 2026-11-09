import { FIRMWARE, STORAGE, STORAGE_CTRL } from '../config.js';

// PC tarafı depo denetleyicisi (handshake). Yalnızca olay veriyolu üzerinden konuşur:
//   dinler: fabrika/konveyor/karar, fabrika/konveyor/durum (urun_yonlendirildi), fabrika/tampon/durum, fabrika/depo/durum
//   yayınlar: fabrika/depo/komut {kol, hedef}
// Kurallar:
//   * Kol A: OK kutusunda (yerleşmiş) ürün var, Kol A boş, tampon boş ve ayrılmış değil -> 'tampon' komutu.
//   * Kol B: tampon dolu, Kol B boş, boş raf hücresi var -> hücre komutu.
//   * Tampon bir ürünle ayrılır (Kol A komutundan, tampon sensörü Kol B alıp "boş" diyene kadar): Kol A ikinci ürünü
//     aynı anda getirmez. Kollar tampon bölgesine aynı anda giremez (kilit ESP32 #2'de, testle doğrulanır).
//   * Besleme kapısı (canFeed): OK kararlı ürün Kol A tarafından alınana kadar ve depo doluyken yeni ürün bırakılmaz;
//     aksi halde ürün OK kutusunda yığılıp rampayı tıkar.
export class StorageController {
  constructor({ sim, bus }) {
    this.sim = sim; this.bus = bus;
    this.cellOrder = STORAGE.racks.flatMap((r) => STORAGE.shelfTops.map((_, i) => `${r.id}${i + 1}`));
    this.racks = Object.fromEntries(this.cellOrder.map((c) => [c, null]));   // hücre -> urun_id
    this.reserved = new Set();            // komut verilmiş ama henüz dolmamış hücreler
    this.tray = [];                       // OK kutusunda yerleşmiş, Kol A bekleyen ürün kimlikleri
    this.arrivingOk = 0;                  // karar OK, henüz Kol A tarafından alınmamış ürün sayısı (besleme kapısı için)
    this.bufferFull = false;              // tampon IR sensörü
    this.bufferReserved = false;          // Kol A komutundan Kol B alıp tampon boşalana kadar
    this._bufferSeenFull = false;
    this.bufferProduct = null;            // tampondaki ürün kimliği
    this.arms = { A: { busy: false, retries: 0, task: null }, B: { busy: false, retries: 0, task: null } };
    this.stored = 0;
    this.fault = null;                    // kalıcı arıza (yeniden deneme tükendi)
    this.full = false;                    // depo dolu bildirimi yapıldı mı
    bus.subscribe('fabrika/konveyor/karar', (p) => { if (p.sonuc === 'OK') this.arrivingOk++; });
    bus.subscribe('fabrika/konveyor/durum', (p) => this._onConveyor(p));
    bus.subscribe('fabrika/tampon/durum', (p) => this._onBuffer(p));
    bus.subscribe('fabrika/depo/durum', (p) => this._onArm(p));
  }

  // Besleme kapısı: yeni ürün bırakılabilir mi
  canFeed() {
    if (this.fault) return false;
    const inventory = this.stored + this.reserved.size + this.tray.length + (this.bufferProduct ? 1 : 0) + this.arrivingOk;
    return this.arrivingOk === 0 && inventory < this.cellOrder.length;
  }

  freeCells() { return this.cellOrder.filter((c) => this.racks[c] === null && !this.reserved.has(c)); }

  snapshot() {
    return { racks: { ...this.racks }, tray: [...this.tray], bufferFull: this.bufferFull, bufferProduct: this.bufferProduct,
      arms: { A: this.arms.A.busy, B: this.arms.B.busy }, stored: this.stored, fault: this.fault, full: this.full };
  }

  _cmd(kol, hedef) {
    this.arms[kol].busy = true; this.arms[kol].task = hedef;
    this.bus.publish('fabrika/depo/komut', { kaynak: 'pc', kol, hedef }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatencyPc) });
  }

  _onConveyor(p) {
    if (p.olay === 'urun_yonlendirildi' && p.hedef === 'ok_kutusu') {
      // Ürün rampadan kutuya kayıp tampon çubuğuna dayanır; kutuda sensör yok, süre beklenir
      this.sim.schedule(STORAGE_CTRL.traySettle, () => { this.tray.push(p.urun_id); this._dispatch(); });
    }
  }

  _onBuffer({ durum }) {
    this.bufferFull = durum === 'dolu';
    if (this.bufferFull) this._bufferSeenFull = true;
    else if (this.bufferReserved && this._bufferSeenFull) {      // Kol B ürünü aldı: tampon yeniden kullanılabilir
      this.bufferReserved = false; this._bufferSeenFull = false; this.bufferProduct = null;
    }
    this._dispatch();
  }

  _onArm(p) {
    if (p.kaynak !== 'esp32-2') return;
    const arm = this.arms[p.kol];
    if (!arm) return;
    if (p.durum === 'mesgul' && p.asama === 'alindi') {
      if (p.kol === 'A') this.arrivingOk = Math.max(0, this.arrivingOk - 1);      // tepsi boşaldı: besleme açılabilir
    } else if (p.durum === 'tamam') {
      arm.busy = false; arm.retries = 0;
      if (p.kol === 'B') {                                                          // ürün rafa yerleşti
        this.reserved.delete(p.hedef); this.racks[p.hedef] = arm.product ?? null; arm.product = null;
        this.stored++;
      }
    } else if (p.durum === 'hata') {
      this._onArmError(p, arm);
    }
    this._dispatch();
  }

  // Kol hatası: tutulamadıysa kısa bekleyip aynı görevi yeniden dene; sürekli başarısızsa kalıcı arıza
  _onArmError(p, arm) {
    if (p.neden === 'mesgul') return;                          // zaten çalışan koldu: komut yinelendi, yok say
    arm.busy = false;
    if (p.neden === 'tutulamadi' && arm.retries < STORAGE_CTRL.retries) {
      arm.retries++;
      const kol = p.kol, task = arm.task;
      arm.busy = true;                                         // yeniden deneme beklenirken başka komut verilmesin
      this.sim.schedule(STORAGE_CTRL.retryDelay, () => { if (!this.fault) this._cmd(kol, task); });
      return;
    }
    this.fault = { kol: p.kol, neden: p.neden, hedef: arm.task };
    this.bus.publish('fabrika/depo/durum', { kaynak: 'pc', olay: 'depo_ariza', kol: p.kol, neden: p.neden });
  }

  _dispatch() {
    if (this.fault) return;
    const free = this.freeCells();
    // Kol B: tampondaki ürünü boş hücreye taşı
    if (this.bufferFull && !this.arms.B.busy && this.bufferProduct !== null && free.length) {
      const cell = free[0];
      this.reserved.add(cell);
      this.arms.B.product = this.bufferProduct;
      this._cmd('B', cell);
    }
    // Kol A: OK kutusundaki ürünü tampona taşı
    if (this.tray.length && !this.arms.A.busy && !this.bufferFull && !this.bufferReserved && free.length > (this.bufferProduct !== null ? 1 : 0)) {
      this.bufferProduct = this.tray.shift();
      this.bufferReserved = true; this._bufferSeenFull = false;
      this._cmd('A', 'tampon');
    }
    if (!this.full && free.length === 0 && this.reserved.size === 0) {
      this.full = true;
      this.bus.publish('fabrika/depo/durum', { kaynak: 'pc', olay: 'depo_dolu' });
    }
  }
}
