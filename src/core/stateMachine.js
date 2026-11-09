import { FIRMWARE, LINE } from '../config.js';

// PC tarafı hat denetimi: ürün akışının durum makinesi.
// Yalnızca olay veriyolu üzerinden konuşur (gerçek donanımla aynı konular).
// Şimdiki kapsam (Aşama 2): besleme -> bant -> IR noktası -> denetim bekleme -> ilerleme.
export const STATES = {
  DURDU: 'DURDU',               // hat kapalı
  BOS: 'BOS',                   // bant başı ve IR noktası boş, ürün bırakılabilir
  BESLENIYOR: 'BESLENIYOR',     // ürün bırakıldı, IR noktasına doğru ilerliyor
  IR_ALGILANDI: 'IR_ALGILANDI', // ürün ışını kesti, bant duruyor
  DENETIM: 'DENETIM',           // bant durdu, kamera denetimi bekleniyor
  ILERLIYOR: 'ILERLIYOR',       // denetim bitti, ürün bant sonuna gidiyor
};

export class LineController {
  constructor({ sim, bus }) {
    this.sim = sim; this.bus = bus;
    this.state = STATES.DURDU;
    this.counters = { birakilan: 0, ir: 0, denetlenen: 0 };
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
          // Aşama 3'te burada kamera + YOLOv8 kararı beklenecek
          this._later(LINE.inspectionTime, () => this._inspectionDone());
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

  _inspectionDone() {
    if (this.state !== STATES.DENETIM) return;
    this.counters.denetlenen++;
    this._cmd('fabrika/konveyor/komut', { komut: 'baslat' });
    this._setState(STATES.ILERLIYOR);
  }
}
