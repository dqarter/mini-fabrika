import { ARM, ARM_TASKS, FIRMWARE } from '../config.js';
import { fk, ik, planJoint, planLinear } from '../core/armKinematics.js';
import { Servo } from '../core/actuators.js';

// ESP32 #1 sahte yazılımı, kol tarafı (aynı kart): taban, omuz, dirsek ve tutucu servoları (LEDC PWM).
// Donanıma yalnızca `hw` arayüzüyle dokunur:
//   hw.setArm({yaw, shoulder, elbow, grip})   servo çıkışları (radyan, grip 0..1)
//   hw.gripHalf()                             parmak yarım açıklığı geri bildirimi (cm)
// Konular: dinler fabrika/depo/komut {kol, hedef}; yayınlar fabrika/depo/durum {kol, durum, hedef, asama, neden}.
//   Tek görev: hedef 'hazne' (cepten al, sağlam haznesine bırak).
//
// Hareket: cebin üstüne gel, dikey in, kapan, dikey kalk, haznenin üstüne dön, in, bırak, eve dön.
const up = (p, y = ARM.carryY) => ({ ...p, y });

export class Esp32Arm {
  constructor({ sim, bus, hw }) {
    this.sim = sim; this.bus = bus; this.hw = hw;
    this.q = { yaw: ARM.home.yaw, shoulder: ARM.home.shoulder, elbow: ARM.home.elbow };
    this.grip = new Servo({ angle: ARM.home.grip, rateDegPerSec: ARM.grip.ratePerSec, min: 0, max: 1 });   // oran/s
    this.ops = []; this.op = null; this.motion = null; this.t = 0;
    this.busy = false; this.target = null; this.failure = null;
    this.slot = 0;                    // sıradaki hazne bırakma noktası
    hw.setArm({ ...this.q, grip: ARM.home.grip });
    bus.subscribe('fabrika/depo/komut', (p) => this._onCommand(p));
  }

  _send(payload) {
    this.bus.publish('fabrika/depo/durum', { kaynak: 'esp32-1', kol: ARM.id, ...payload },
      { delay: this.sim.rng.range(...FIRMWARE.mqttLatency) });
  }

  _onCommand({ kol, hedef }) {
    if (kol !== ARM.id) return;
    if (this.busy) { this._send({ durum: 'hata', neden: 'mesgul' }); return; }
    if (hedef !== 'hazne') { this._send({ durum: 'hata', neden: 'gecersiz_hedef' }); return; }
    this.busy = true; this.target = hedef; this.ops = Esp32Arm.plan(this.slot); this.op = null;
    this.slot = (this.slot + 1) % ARM_TASKS.binSlots.length;
    this._send({ durum: 'mesgul', hedef });
  }

  // Görev işlem listesi. joint: IK hedefine eklem hareketi, line: tcp doğrusal, q: açık eklem hedefi,
  // grip: tutucu, kontrol: tutuş kontrolü.
  static plan(slot = 0) {
    const P = ARM_TASKS.pocketPick, [dx, dz] = ARM_TASKS.binSlots[slot];
    const B = { ...ARM_TASKS.binDrop, x: ARM_TASKS.binDrop.x + dx, z: ARM_TASKS.binDrop.z + dz };
    return [
      { type: 'grip', to: 1 }, { type: 'joint', to: up(P) }, { type: 'line', to: P },
      { type: 'grip', to: 0 }, { type: 'kontrol' }, { type: 'line', to: up(P) },
      { type: 'joint', to: up(B) }, { type: 'line', to: B }, { type: 'grip', to: 1 },
      { type: 'line', to: up(B) }, { type: 'q', to: ARM.home },
    ];
  }

  // Bir işlemin hareketi (cur: işlemin başındaki eklem açıları). Hareket gerektirmeyen işlemler için null,
  // planlanamazsa {error}. Testler de bunu kullanarak yolları örnekler.
  static motion(op, cur) {
    if (op.type === 'q') return planJoint(cur, op.to);
    if (op.type === 'joint') {
      const q = ik(op.to);
      return q.error ? { error: q.error } : planJoint(cur, q);
    }
    if (op.type === 'line') return planLinear(fk(cur).tcp, op.to);
    return null;
  }

  // Güvenli sonlandırma: parmakları aç, bulunulan noktadan taşıma yüksekliğine çık, eve dön
  _fail(neden) {
    const from = fk(this.q).tcp;
    this.ops = [{ type: 'grip', to: 1 }, ...(from.y < ARM.carryY ? [{ type: 'line', to: up(from) }] : []), { type: 'q', to: ARM.home }];
    this.op = null; this.failure = neden;
  }

  _finish() {
    const neden = this.failure;
    this.busy = false; this.failure = null;
    this._send(neden ? { durum: 'hata', neden } : { durum: 'tamam', hedef: this.target });
  }

  _begin(op) {
    this.op = op; this.t = 0;
    const m = Esp32Arm.motion(op, this.q);
    if (m?.error) { this._fail(m.error); return; }
    this.motion = m;
    if (op.type === 'grip') this.grip.setTarget(op.to);
  }

  step(dt) {
    this.grip.step(dt);
    if (this.busy && !this.op) {
      const next = this.ops.shift();
      if (!next) this._finish(); else this._begin(next);
    }
    const op = this.op;
    if (op && this.motion) {
      this.t += dt;
      this.q = this.motion.at(Math.min(this.t, this.motion.duration));
      if (this.t >= this.motion.duration) this.op = null;
    } else if (op?.type === 'grip') {
      if (this.grip.settled) this.op = null;
    } else if (op?.type === 'kontrol') {
      // Kapanma bitti: parmaklar ürüne dayandıysa tutuldu
      if (this.hw.gripHalf() < ARM_TASKS.gripStallHalf) this._fail('tutulamadi');
      else { this.op = null; this._send({ durum: 'mesgul', asama: 'alindi', hedef: this.target }); }
    }
    this.hw.setArm({ ...this.q, grip: this.grip.angle });
  }
}
