import { BELT, FIRMWARE, GATES, INSPECTION, IR, PRODUCT, PUSHER, SORTING } from '../config.js';
import { BeltMotor, Servo } from '../core/actuators.js';

// ESP32 #1 sahte yazılımı: besleme itici, bant motoru, IR sensör, OK kapısı ve hatalı küreği.
// Donanıma yalnızca `hw` arayüzüyle dokunur (gerçek ESP32'deki GPIO'nun karşılığı):
//   hw.irBlocked() -> bool                   ışın kesik mi (ham okuma)
//   hw.setBelt(speedCmPerSec)                motor sürücü çıkışı (fiziksel bant hızı)
//   hw.setPusherAngle(deg)                   besleme itici servosu
//   hw.setGates(okFrac, badFrac)             kapı servoları: 0 kapalı/dinlenme, 1 açık/itilmiş
// Konular: dinler fabrika/konveyor/komut, fabrika/konveyor/karar, fabrika/besleme/komut;
//          yayınlar fabrika/konveyor/durum.
//
// Ürün takibi: IR noktasından sonra bant yolu integre edilir (motor enkoderi gibi). Karar HATALI ise ürün
// itici kürek konumuna gelince bant durur, küreği iter; OK ise kapı ürün gelmeden açılır, geçince kapanır.
export class Esp32Line {
  constructor({ sim, bus, hw }) {
    this.sim = sim; this.bus = bus; this.hw = hw;
    this.belt = new BeltMotor();
    this.pusher = new Servo({ angle: PUSHER.restAngleDeg, rateDegPerSec: PUSHER.servoRateDegPerSec,
      min: Math.min(PUSHER.restAngleDeg, PUSHER.pushAngleDeg), max: Math.max(PUSHER.restAngleDeg, PUSHER.pushAngleDeg) });
    this.okServo = new Servo({ angle: 0, rateDegPerSec: GATES.servoRateDegPerSec, min: 0, max: GATES.servoRangeDeg });
    this.badServo = new Servo({ angle: 0, rateDegPerSec: GATES.servoRateDegPerSec, min: 0, max: GATES.servoRangeDeg });
    this.run = false;                 // PC komutu
    this.hold = false;                // yerel bekleme (itme sırasında bant durur)
    this.factor = BELT.speedSteps.normal;
    this.irState = false;             // filtrelenmiş
    this._irRaw = false;
    this._irSince = 0;
    this._pushing = false;
    this._stopTimer = null;
    this._announceStop = false;
    this._gateHoldUntil = 0;
    this.tracks = [];                 // { x, sonuc, urunId, durum }
    this._beamX = (IR.x[0] + IR.x[1]) / 2;
    bus.subscribe('fabrika/konveyor/komut', (p) => this._onBeltCommand(p));
    bus.subscribe('fabrika/besleme/komut', (p) => this._onFeedCommand(p));
    bus.subscribe('fabrika/konveyor/karar', (p) => this._onDecision(p));
    // Kol A ürünü OK çıkış bandından aldı: kanat artık süpürebilir, kısa süre sonra kapanır (ürün kalkarken değmesin)
    this._trayOccupied = false;
    bus.subscribe('fabrika/depo/durum', (p) => {
      if (p.kaynak === 'esp32-2' && p.kol === 'A' && p.asama === 'alindi') {
        this._trayOccupied = false;
        this._gateHoldUntil = this.sim.time + SORTING.gateCloseDelay;
      }
    });
  }

  _send(topic, payload) {
    this.bus.publish(topic, { kaynak: 'esp32-1', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatency) });
  }

  _onBeltCommand({ komut, hiz }) {
    if (komut === 'baslat') this.run = true;
    else if (komut === 'durdur') { this.run = false; this._announceStop = true; }
    else if (komut === 'hiz' && BELT.speedSteps[hiz] !== undefined) this.factor = BELT.speedSteps[hiz];
    this._applyBelt();
    this._send('fabrika/konveyor/durum', { olay: this.run ? 'bant_basladi' : 'bant_durdurma_komutu', hiz: this.factor });
  }

  _applyBelt() { this.belt.command({ run: this.run && !this.hold, factor: this.factor }); }

  _onFeedCommand({ komut }) {
    if (komut !== 'birak' || this._pushing) return;
    this._pushing = 'itiyor';
    this.pusher.setTarget(PUSHER.pushAngleDeg);
  }

  // PC kararı: IR noktasında bekleyen (henüz kararı olmayan) en eski ize atanır
  _onDecision({ sonuc, urun_id: urunId }) {
    const t = this.tracks.find((q) => q.sonuc === null);
    if (t) { t.sonuc = sonuc; t.urunId = urunId; }
  }

  // Her simülasyon adımında çağrılır
  step(dt) {
    const v = this.belt.step(dt);
    this.hw.setBelt(v);
    this.pusher.step(dt);
    this.hw.setPusherAngle(this.pusher.angle);
    this._stepFeed();
    this._stepIr();
    this._stepSorting(dt, v);
    this.okServo.step(dt); this.badServo.step(dt);
    this.hw.setGates(this.okServo.angle / GATES.servoRangeDeg, this.badServo.angle / GATES.servoRangeDeg);

    // Durdurma komutu (PC ya da IR) verildiyse bant tamamen durunca bir kez bildir. Bant zaten duruyorsa
    // (ör. itme sırasında bekleme) hemen bildirilir: PC'nin beklediği olay kaybolmaz.
    if (this._announceStop && v < 1e-3 && !this.run) {
      this._announceStop = false;
      this._send('fabrika/konveyor/durum', { olay: 'bant_durdu', hiz: 0 });
    }
  }

  // İtici döngüsü: it -> kısa bekle -> geri çekil -> boşta
  _stepFeed() {
    if (this._pushing === 'itiyor' && this.pusher.settled) {
      this._pushing = 'bekliyor';
      this.sim.schedule(PUSHER.retractAfter, () => {
        this.pusher.setTarget(PUSHER.restAngleDeg);
        this._pushing = 'geri';
      });
    } else if (this._pushing === 'geri' && this.pusher.settled) {
      this._pushing = false;
    }
  }

  // IR: debounce, kenar algılama
  _stepIr() {
    const raw = this.hw.irBlocked();
    if (raw !== this._irRaw) { this._irRaw = raw; this._irSince = this.sim.time; }
    if (raw !== this.irState && (this.sim.time - this._irSince) * 1000 >= IR.debounceMs) {
      this.irState = raw;
      this._onIr(raw);
    }
  }

  _onIr(blocked) {
    if (blocked) {
      // Aynı ürün ışını tekrar kesebilir (ışına yanaşıp durmuş, sonra yeniden yola çıkmış). Işının yakınında
      // zaten bir iz varsa bu yeni bir ürün değildir: yeni iz açılmaz, bant yeniden durdurulmaz.
      if (this.tracks.some((t) => Math.abs(t.x - this._beamX) < IR.mergeRadius)) return;
      this._send('fabrika/konveyor/durum', { olay: 'urun_geldi' });
      // Işın ürünün ön yüzü değince tetiklenir: ürün merkezi ışının yarım ürün boyu gerisindedir
      this.tracks.push({ x: this._beamX - PRODUCT.size[0] / 2, sonuc: null, urunId: null, durum: 'izleniyor' });
      // Ürün ortalanana kadar bekle, sonra yerel olarak bandı durdur (ESP32 kendi karar verir)
      this._stopTimer?.();
      this._stopTimer = this.sim.schedule(IR.stopDelay, () => {
        this.run = false;
        this._announceStop = true;
        this._applyBelt();
      });
    } else {
      this._send('fabrika/konveyor/durum', { olay: 'ir_serbest' });
    }
  }

  // Takip ve ayırma: yol integrasyonu, hatalı itme, OK kapısı
  _stepSorting(dt, v) {
    for (const t of this.tracks) t.x += v * dt;

    // Hatalı ürün: kürek konumuna yavaşlama mesafesi payıyla yaklaşınca bandı durdur
    const decel = (v * v) / (2 * this.belt.accel);
    const bad = this.tracks.find((t) => t.sonuc === INSPECTION.labels.bad);
    if (bad && bad.durum === 'izleniyor' && bad.x + decel >= SORTING.pushX) {
      bad.durum = 'durduruluyor';
      this.hold = true;
      this._applyBelt();
    }
    if (bad && bad.durum === 'durduruluyor' && v < 1e-3) {
      bad.durum = 'itiliyor';
      this.badServo.setTarget(GATES.servoRangeDeg);
    }
    if (bad && bad.durum === 'itiliyor' && this.badServo.settled) {
      bad.durum = 'bekliyor';
      this.sim.schedule(SORTING.retractAfter, () => { this.badServo.setTarget(0); bad.durum = 'geri'; });
    }
    if (bad && bad.durum === 'geri' && this.badServo.settled) {
      this._done(bad, 'hatali_kutusu');
      this.hold = false;
      this._applyBelt();
    }

    // OK kapısı: açılma bölgesindeki OK ürün varken açık, aksi halde kapalı
    const okInZone = this.tracks.some((t) => t.sonuc === INSPECTION.labels.ok && t.x >= SORTING.okOpenX && t.x <= SORTING.okCloseX);
    // Kanat açık kalır: OK ürün geçerken, ürün çıkış bandında Kol A'yı beklerken ve alındıktan sonra kısa süre.
    // (Kanat çıkış bandı şeridini süpürdüğü için ürün varken kapanmamalı.)
    const holdOpen = this._trayOccupied || this.sim.time < this._gateHoldUntil;
    this.okServo.setTarget(okInZone || holdOpen ? GATES.servoRangeDeg : 0);
    for (const t of [...this.tracks]) {
      if (t.sonuc === INSPECTION.labels.ok && t.x > SORTING.okCloseX) {
        this._trayOccupied = true;                               // ürün çıkış bandında; Kol A alana kadar kanat açık
        this._done(t, 'ok_kutusu');
      }
      else if (t.x > SORTING.trackLossX) this._done(t, 'kayip');
    }
  }

  _done(track, hedef) {
    this.tracks = this.tracks.filter((q) => q !== track);
    this._send('fabrika/konveyor/durum', { olay: 'urun_yonlendirildi', urun_id: track.urunId, sonuc: track.sonuc, hedef });
  }
}
