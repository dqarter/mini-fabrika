import { FIRMWARE, INSPECTION } from '../config.js';

// PC tarafı hat denetimi: istasyonun durum makinesi. Yalnızca olay veriyolu üzerinden konuşur (gerçek donanımla
// aynı konular). Ürün banda elle konur; IR noktasında bant durur, kamera + YOLOv8 karar verir, karar ESP32'ye gider.
// İtme, bandın yeniden başlaması ve zaman aşımı ESP32'dedir (bağlantı koparsa hat kendini korur).
export const STATES = {
  DURDU: 'DURDU',               // hat kapalı
  BOS: 'BOS',                   // istasyon boş, ürün bekleniyor
  IR_ALGILANDI: 'IR_ALGILANDI', // ürün ışını kesti, bant duruyor
  DENETIM: 'DENETIM',           // bant durdu, kamera + YOLOv8 sonucu bekleniyor
  YONLENDIRILIYOR: 'YONLENDIRILIYOR', // karar gönderildi; ürün cebe itiliyor ya da bozuk kutusuna gidiyor
};

export class LineController {
  // vision: { inspect(cb) } (gerçekte YOLOv8; simülasyonda mock/yolo.js)
  constructor({ sim, bus, vision }) {
    this.sim = sim; this.bus = bus; this.vision = vision;
    this.lastDecision = null;
    this.counters = { ir: 0, denetlenen: 0, ok: 0, hatali: 0, yanlis: 0, cep: 0, bozuk: 0, zaman_asimi: 0 };
    this.state = STATES.DURDU;
    this._inspection = 0;               // geç gelen YOLO sonucunu ayırt etmek için sayaç
    bus.subscribe('fabrika/konveyor/durum', (p) => this._onConveyor(p));
  }

  _cmd(topic, payload) {
    this.bus.publish(topic, { kaynak: 'pc', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatencyPc) });
  }

  get running() { return this.state !== STATES.DURDU; }

  start() {
    if (this.running) return;
    this._cmd('fabrika/konveyor/komut', { komut: 'baslat' });
    this.state = STATES.BOS;
  }

  stop() {
    this._cmd('fabrika/konveyor/komut', { komut: 'durdur' });
    this.state = STATES.DURDU;
  }

  _onConveyor({ olay, hedef, neden }) {
    if (!this.running) return;
    if (olay === 'urun_geldi' && this.state === STATES.BOS) {
      this.counters.ir++;
      this.state = STATES.IR_ALGILANDI;
    } else if (olay === 'bant_durdu' && this.state === STATES.IR_ALGILANDI) {
      this.state = STATES.DENETIM;
      const n = ++this._inspection;
      this.vision.inspect((res) => { if (n === this._inspection) this._inspectionDone(res); });
    } else if (olay === 'urun_yonlendirildi') {
      if (hedef === 'cep') this.counters.cep++; else this.counters.bozuk++;
      if (neden === 'zaman_asimi') this.counters.zaman_asimi++;
      this._inspection++;               // zaman aşımından sonra gelen YOLO sonucu yok sayılır
      this.state = STATES.BOS;
    }
  }

  // YOLOv8 sonucu geldi: kararı yayınla (ESP32 uygular)
  _inspectionDone({ sonuc, guven, urun_id: urunId, gercek }) {
    if (this.state !== STATES.DENETIM) return;
    this.counters.denetlenen++;
    if (sonuc === INSPECTION.labels.ok) this.counters.ok++; else this.counters.hatali++;
    if (gercek && gercek !== sonuc) this.counters.yanlis++;     // yalnızca simülasyon istatistiği
    this.lastDecision = { sonuc, guven, urun_id: urunId };
    this._cmd('fabrika/konveyor/karar', { sonuc, guven, urun_id: urunId });
    this.state = STATES.YONLENDIRILIYOR;
  }
}
