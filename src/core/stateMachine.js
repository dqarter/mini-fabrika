import { FIRMWARE, INSPECTION, LINE, STORAGE_CTRL } from '../config.js';

// PC tarafı hat denetimi: ürün akışının durum makinesi.
// Yalnızca olay veriyolu üzerinden konuşur (gerçek donanımla aynı konular).
// Şimdiki kapsam (Aşama 3): besleme -> bant -> IR noktası -> kamera denetimi -> karar -> ilerleme.
export const STATES = {
  DURDU: 'DURDU',               // hat kapalı
  BOS: 'BOS',                   // bant başı ve IR noktası boş, ürün bırakılabilir
  BESLENIYOR: 'BESLENIYOR',     // ürün bırakıldı, IR noktasına doğru ilerliyor
  IR_ALGILANDI: 'IR_ALGILANDI', // ürün ışını kesti, bant duruyor
  DENETIM: 'DENETIM',           // bant durdu, kamera + YOLOv8 sonucu bekleniyor
  ILERLIYOR: 'ILERLIYOR',       // karar verildi, ürün bant sonuna gidiyor
};

export class LineController {
  // vision: { inspect(cb) } (gerçekte YOLOv8; simülasyonda mock/yolo.js)
  constructor({ sim, bus, vision }) {
    this.sim = sim; this.bus = bus; this.vision = vision;
    this.feedGate = null;                // () => bool; depo denetleyicisi bağlar
    this.lastDecision = null;
    this.counters = { birakilan: 0, ir: 0, denetlenen: 0, ok: 0, hatali: 0, yanlis: 0 };
    this.state = STATES.DURDU;
    this._timers = [];
    bus.subscribe('fabrika/konveyor/durum', (p) => this._onConveyor(p));
  }

  _cmd(topic, payload) {
    this.bus.publish(topic, { kaynak: 'pc', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatencyPc) });
  }

  start() {
    if (this.state !== STATES.DURDU) return;
    this._cmd('fabrika/konveyor/komut', { komut: 'baslat' });
    this._setState(STATES.BOS);
    this._later(LINE.feedGap, () => this._feed());
  }

  stop() {
    this._timers.forEach((c) => c());
    this._timers = [];
    this._cmd('fabrika/konveyor/komut', { komut: 'durdur' });
    this._setState(STATES.DURDU);
  }

  _later(delay, fn) { this._timers.push(this.sim.schedule(delay, fn)); }

  _setState(s) { this.state = s; }

  _feed() {
    if (this.state !== STATES.BOS) return;
    // Besleme kapısı (depo denetleyicisi): OK ürün Kol A'ya kadar yığılmasın, depo doluyken ürün bırakılmasın
    if (this.feedGate && !this.feedGate()) { this._later(STORAGE_CTRL.feedRecheck, () => this._feed()); return; }
    this._cmd('fabrika/besleme/komut', { komut: 'birak' });
    this.counters.birakilan++;
    this._setState(STATES.BESLENIYOR);
  }

  _onConveyor({ olay }) {
    switch (olay) {
      case 'urun_geldi':
        if (this.state === STATES.BESLENIYOR || this.state === STATES.BOS) {
          this.counters.ir++;
          this._setState(STATES.IR_ALGILANDI);
        }
        break;
      case 'bant_durdu':
        if (this.state === STATES.IR_ALGILANDI) {
          this._setState(STATES.DENETIM);
          this.vision.inspect((res) => this._inspectionDone(res));
        }
        break;
      case 'ir_serbest':
        if (this.state === STATES.ILERLIYOR) {
          this._setState(STATES.BOS);
          this._later(LINE.feedGap, () => this._feed());
        }
        break;
      default:
    }
  }

  // YOLOv8 sonucu geldi: kararı yayınla, bandı yeniden başlat
  _inspectionDone({ sonuc, guven, urun_id: urunId, gercek }) {
    if (this.state !== STATES.DENETIM) return;
    this.counters.denetlenen++;
    if (sonuc === INSPECTION.labels.ok) this.counters.ok++; else this.counters.hatali++;
    if (gercek && gercek !== sonuc) this.counters.yanlis++;     // yalnızca simülasyon istatistiği
    this.lastDecision = { sonuc, guven, urun_id: urunId };
    this._cmd('fabrika/konveyor/karar', { sonuc, guven, urun_id: urunId });
    this._cmd('fabrika/konveyor/komut', { komut: 'baslat' });
    this._setState(STATES.ILERLIYOR);
  }
}
