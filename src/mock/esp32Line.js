import { BELT, FIRMWARE, IR, PUSHER } from '../config.js';
import { BeltMotor, Servo } from '../core/actuators.js';

// ESP32 #1 sahte yazılımı: besleme itici, bant motoru, IR sensör.
// Donanıma yalnızca `hw` arayüzüyle dokunur (gerçek ESP32'deki GPIO'nun karşılığı):
//   hw.irBlocked() -> bool           ışın kesik mi (ham okuma)
//   hw.setBelt(speedCmPerSec)        motor sürücü çıkışı (fiziksel bant hızı)
//   hw.setPusherAngle(deg)           servo çıkışı
// Konular: dinler fabrika/konveyor/komut, fabrika/besleme/komut; yayınlar fabrika/konveyor/durum.
export class Esp32Line {
  constructor({ sim, bus, hw }) {
    this.sim = sim; this.bus = bus; this.hw = hw;
    this.belt = new BeltMotor();
    this.pusher = new Servo({ angle: PUSHER.restAngleDeg, rateDegPerSec: PUSHER.servoRateDegPerSec,
      min: Math.min(PUSHER.restAngleDeg, PUSHER.pushAngleDeg), max: Math.max(PUSHER.restAngleDeg, PUSHER.pushAngleDeg) });
    this.run = false;
    this.factor = BELT.speedSteps.normal;
    this.irState = false;           // filtrelenmiş
    this._irRaw = false;
    this._irSince = 0;
    this._pushing = false;
    this._stopTimer = null;
    this._wasMoving = false;
    bus.subscribe('fabrika/konveyor/komut', (p) => this._onBeltCommand(p));
    bus.subscribe('fabrika/besleme/komut', (p) => this._onFeedCommand(p));
    // PC'nin kararı: ürün bant sonuna gelince kapıları buna göre sürecek (Aşama 4)
    this.decisions = [];
    bus.subscribe('fabrika/konveyor/karar', (p) => this.decisions.push({ sonuc: p.sonuc, guven: p.guven, urun_id: p.urun_id }));
  }

  _send(topic, payload) {
    this.bus.publish(topic, { kaynak: 'esp32-1', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatency) });
  }

  _onBeltCommand({ komut, hiz }) {
    if (komut === 'baslat') this.run = true;
    else if (komut === 'durdur') this.run = false;
    else if (komut === 'hiz' && BELT.speedSteps[hiz] !== undefined) this.factor = BELT.speedSteps[hiz];
    this._applyBelt();
    this._send('fabrika/konveyor/durum', { olay: this.run ? 'bant_basladi' : 'bant_durdurma_komutu', hiz: this.factor });
  }

  _applyBelt() { this.belt.command({ run: this.run, factor: this.factor }); }

  _onFeedCommand({ komut }) {
    if (komut !== 'birak' || this._pushing) return;
    this._pushing = 'itiyor';
    this.pusher.setTarget(PUSHER.pushAngleDeg);
  }

  // Her simülasyon adımında çağrılır
  step(dt) {
    // Bant motoru ve itici servo
    const v = this.belt.step(dt);
    this.hw.setBelt(v);
    this.pusher.step(dt);
    this.hw.setPusherAngle(this.pusher.angle);

    // İtici döngüsü: it -> kısa bekle -> geri çekil -> boşta
    if (this._pushing === 'itiyor' && this.pusher.settled) {
      this._pushing = 'bekliyor';
      this.sim.schedule(PUSHER.retractAfter, () => {
        this.pusher.setTarget(PUSHER.restAngleDeg);
        this._pushing = 'geri';
      });
    } else if (this._pushing === 'geri' && this.pusher.settled) {
      this._pushing = false;
    }

    // IR: debounce
    const raw = this.hw.irBlocked();
    if (raw !== this._irRaw) { this._irRaw = raw; this._irSince = this.sim.time; }
    if (raw !== this.irState && (this.sim.time - this._irSince) * 1000 >= IR.debounceMs) {
      this.irState = raw;
      this._onIr(raw);
    }

    // Bant tamamen durunca bildir
    const moving = v > 1e-3;
    if (this._wasMoving && !moving && !this.run) this._send('fabrika/konveyor/durum', { olay: 'bant_durdu', hiz: 0 });
    this._wasMoving = moving;
  }

  _onIr(blocked) {
    if (blocked) {
      this._send('fabrika/konveyor/durum', { olay: 'urun_geldi' });
      // Ürün ortalanana kadar bekle, sonra yerel olarak bandı durdur (ESP32 kendi karar verir)
      this._stopTimer?.();
      this._stopTimer = this.sim.schedule(IR.stopDelay, () => {
        this.run = false;
        this._applyBelt();
      });
    } else {
      this._send('fabrika/konveyor/durum', { olay: 'ir_serbest' });
    }
  }
}
