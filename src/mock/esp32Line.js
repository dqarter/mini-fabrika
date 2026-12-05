import { BELT, FIRMWARE, INSPECTION, IR, POCKET, PUSHER } from '../config.js';
import { BeltMotor, Servo } from '../core/actuators.js';

// ESP32 #1 sahte yazılımı, hat tarafı: bant motoru (L298N), istasyon IR'ı, itici servo, cep IR'ı.
// Donanıma yalnızca `hw` arayüzüyle dokunur (gerçek ESP32'deki GPIO'nun karşılığı):
//   hw.irBlocked() -> bool          istasyon IR'ı (ham okuma)
//   hw.pocketOccupied() -> bool     cep IR'ı (ham okuma)
//   hw.setBelt(speedCmPerSec)       motor sürücü çıkışı (fiziksel bant hızı)
//   hw.setPusherAngle(deg)          itici servosu
// Konular: dinler fabrika/konveyor/komut, fabrika/konveyor/karar;
//          yayınlar fabrika/konveyor/durum, fabrika/tampon/durum (cep boş/dolu).
//
// İstasyon kararı yereldir (spec 2A.2): ürün IR noktasında ortalanınca bant durur. OK gelirse cep boşalınca
// itilir, sonra bant devam eder. HATALI gelirse ya da karar zaman aşımına uğrarsa bant devam eder, ürün bant
// sonundan bozuk kutusuna düşer. PC yalnızca başlat/durdur ve kararı gönderir.
const ST = { BOS: 'bos', DURUYOR: 'duruyor', KARAR: 'karar_bekliyor', CEP: 'cep_bekliyor', ITIYOR: 'itiyor', GERI: 'geri' };
export const STATION = ST;

export class Esp32Line {
  constructor({ sim, bus, hw }) {
    this.sim = sim; this.bus = bus; this.hw = hw;
    this.belt = new BeltMotor();
    this.pusher = new Servo({ angle: PUSHER.restAngleDeg, rateDegPerSec: PUSHER.servoRateDegPerSec,
      min: Math.min(PUSHER.restAngleDeg, PUSHER.pushAngleDeg), max: Math.max(PUSHER.restAngleDeg, PUSHER.pushAngleDeg) });
    this.enabled = false;             // PC komutu (baslat/durdur)
    this.hold = false;                // istasyonda yerel bekleme
    this.factor = BELT.speedSteps.normal;
    this.station = ST.BOS;
    this.decision = null;             // istasyondaki ürün için gelen karar
    this.irState = false;             // filtrelenmiş
    this.pocketState = false;
    this._ir = { raw: false, since: 0 };
    this._pocket = { raw: false, since: 0 };
    this._timers = [];
    this._wasMoving = false;
    bus.subscribe('fabrika/konveyor/komut', (p) => this._onCommand(p));
    bus.subscribe('fabrika/konveyor/karar', (p) => this._onDecision(p));
  }

  _send(topic, payload) {
    this.bus.publish(topic, { kaynak: 'esp32-1', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatency) });
  }

  _later(delay, fn) { this._timers.push(this.sim.schedule(delay, fn)); }

  _onCommand({ komut, hiz }) {
    if (komut === 'baslat') this.enabled = true;
    else if (komut === 'durdur') this.enabled = false;
    else if (komut === 'hiz' && BELT.speedSteps[hiz] !== undefined) this.factor = BELT.speedSteps[hiz];
    else return;
    this._applyBelt();
  }

  _applyBelt() { this.belt.command({ run: this.enabled && !this.hold, factor: this.factor }); }

  // Karar yalnızca istasyonda duran (ya da durmakta olan) ürüne uygulanır; geç gelen karar yok sayılır
  _onDecision({ sonuc, urun_id: urunId }) {
    if (this.station !== ST.DURUYOR && this.station !== ST.KARAR) return;
    this.decision = { sonuc, urunId };
  }

  step(dt) {
    const v = this.belt.step(dt);
    this.hw.setBelt(v);
    this.pusher.step(dt);
    this.hw.setPusherAngle(this.pusher.angle);
    this._stepIr();
    this._stepPocket();
    this._stepStation(v);
    // Bant hareket durumu değişince bildir
    const moving = v > 1e-3;
    if (moving !== this._wasMoving) {
      this._wasMoving = moving;
      this._send('fabrika/konveyor/durum', { olay: moving ? 'bant_basladi' : 'bant_durdu', hiz: moving ? this.factor : 0 });
    }
  }

  // Filtre: ham okuma debounce süresi boyunca sabit kalırsa kabul edilir
  _filter(state, raw, current, ms) {
    if (raw !== state.raw) { state.raw = raw; state.since = this.sim.time; }
    return raw !== current && (this.sim.time - state.since) * 1000 >= ms;
  }

  _stepIr() {
    const raw = this.hw.irBlocked();
    if (!this._filter(this._ir, raw, this.irState, IR.debounceMs)) return;
    this.irState = raw;
    if (raw) {
      this._send('fabrika/konveyor/durum', { olay: 'urun_geldi' });
      if (this.station === ST.BOS) {
        this.station = ST.DURUYOR;
        this.decision = null;
        // Ürün ortalanana kadar bekle, sonra bandı durdur (ESP32 kendi karar verir)
        this._later(IR.stopDelay, () => { this.hold = true; this._applyBelt(); });
      }
    } else {
      this._send('fabrika/konveyor/durum', { olay: 'ir_serbest' });
    }
  }

  _stepPocket() {
    const raw = this.hw.pocketOccupied();
    if (!this._filter(this._pocket, raw, this.pocketState, POCKET.sense.debounceMs)) return;
    this.pocketState = raw;
    this._send('fabrika/tampon/durum', { durum: raw ? 'dolu' : 'bos' });
  }

  _stepStation(v) {
    const OK = INSPECTION.labels.ok;
    switch (this.station) {
      case ST.DURUYOR:
        if (this.hold && v < 1e-3) {
          this.station = ST.KARAR;
          this._timeout = this.sim.schedule(FIRMWARE.decisionTimeout, () => {
            if (this.station === ST.KARAR && !this.decision) this._release('bozuk_kutu', null, 'zaman_asimi');
          });
        }
        break;
      case ST.KARAR:
        if (!this.decision) break;
        this._timeout?.();
        if (this.decision.sonuc === OK) this.station = ST.CEP;
        else this._release('bozuk_kutu', this.decision);
        break;
      case ST.CEP:
        // Kilit: cep doluyken itilmez, bant istasyonda bekler (kol cebi boşaltınca devam)
        if (!this.pocketState) { this.station = ST.ITIYOR; this.pusher.setTarget(PUSHER.pushAngleDeg); }
        break;
      case ST.ITIYOR:
        if (this.pusher.settled) {
          this.station = ST.GERI;
          this._later(PUSHER.retractAfter, () => this.pusher.setTarget(PUSHER.restAngleDeg));
        }
        break;
      case ST.GERI:
        if (this.pusher.settled && this.pusher.angle === PUSHER.restAngleDeg) this._release('cep', this.decision);
        break;
      default:
    }
  }

  // İstasyon işi bitti: bant devam eder
  _release(hedef, decision, neden) {
    this._send('fabrika/konveyor/durum', {
      olay: 'urun_yonlendirildi', hedef, sonuc: decision?.sonuc ?? null, urun_id: decision?.urunId ?? null, ...(neden ? { neden } : {}),
    });
    this.station = ST.BOS;
    this.decision = null;
    this.hold = false;
    this._applyBelt();
  }
}
