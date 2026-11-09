import { ARM, ARM_A, ARM_B, ARM_TASKS, BUFFER_SENSE, FIRMWARE, STORAGE } from '../config.js';
import { fk, ik, planJoint, planLinear } from '../core/armKinematics.js';
import { Servo } from '../core/actuators.js';
import { rackFrame } from '../core/geometry.js';

// ESP32 #2 sahte yazılımı: Kol A ve Kol B (PCA9685 üzerinden servolar), tampon plakası IR sensörü.
// Donanıma yalnızca `hw` arayüzüyle dokunur:
//   hw.setArm(id, {yaw, shoulder, elbow, grip})   servo çıkışları (radyan, grip 0..1)
//   hw.gripHalf(id)                               parmak yarım açıklığı geri bildirimi (cm)
//   hw.bufferOccupied()                           tampon plakası IR okuması (ham)
// Konular: dinler fabrika/depo/komut {kol, hedef}; yayınlar fabrika/depo/durum {kol, durum} ve
//          fabrika/tampon/durum {durum: 'bos'|'dolu'}.
//   Kol A: hedef 'tampon' (OK kutusundan al, tampona bırak). Kol B: hedef raf hücresi, ör. 'A2' (tampondan al).
//
// Hareket: "yüksel, dön, hedefin üstüne gel, in, yatay gir". Kol önce yüksek pozda (bütün nesnelerin üstünde)
// yön değiştirir, hedefin hemen dışındaki bekleme noktasının üstüne gelir, dikey iner ve yatay girer. Eklem
// uzayında tek hamlede tampondan rafa gitmek kolu raf hacminden geçiriyordu (tests/armClearance.test.js yakalar).
const SPECS = { A: ARM_A, B: ARM_B };
const DEG = Math.PI / 180;

// Hücre adı -> tcp noktası (ped merkezi ürün merkezinin biraz üstünde: raf tablasına sürtmesin)
export function cellPoint(name) {
  const rack = STORAGE.racks.find((r) => r.id === name[0]);
  const lv = Number(name.slice(1)) - 1;
  if (!rack || !(lv >= 0 && lv < STORAGE.shelfTops.length)) return null;
  return { x: rack.center[0], z: rack.center[1], y: STORAGE.shelfTops[lv] + STORAGE.productOffsetY + 0.2, rack };
}

// Taban tarafına radyal olarak d kadar geri çekilmiş nokta (yatay girişten önce)
export function approachOf(spec, p, d = ARM_TASKS.approach) {
  const ux = p.x - spec.base[0], uz = p.z - spec.base[1], r = Math.hypot(ux, uz);
  return { x: p.x - (ux / r) * d, y: p.y, z: p.z - (uz / r) * d };
}

// Raf hücresine yatay girişten önceki bekleme mesafesi: radyal olarak geri yürüyüp rafın taban izinin
// (standoff payıyla) dışına çıkılan ilk nokta. Böylece bekleme noktası rafın içinde olmaz.
export function rackStandoff(spec, cell) {
  const m = ARM_TASKS.rackStandoff, f = rackFrame(cell.rack);
  const ux = cell.x - spec.base[0], uz = cell.z - spec.base[1], r = Math.hypot(ux, uz);
  const dx = ux / r, dz = uz / r;
  for (let d = 0; d < 30; d += 0.1) {
    const { lx, lz } = f.toLocal(cell.x - dx * d, cell.z - dz * d);        // rafın yerel çerçevesinde dışarıda mı
    if (!(Math.abs(lx) < f.hw + m && Math.abs(lz) < f.hd + m)) return d;
  }
  return ARM_TASKS.approach;
}
const up = (p, dy) => ({ ...p, y: p.y + dy });
const yawOf = (spec, p) => Math.atan2(-(p.z - spec.base[1]), p.x - spec.base[0]);

// Hedef yaw'a hangi yaw'lardan geçilerek dönüleceği. 180 derecelik belirsizlikte yönü sabitler.
//   Kol A: -x tarafından (enerji bölümüne ve OK servosuna değil); Kol B: hedef -x yönündeyse -z tarafından
//   (raf C'nin ve +z taraftaki rafların üstünden geçmez).
function turnRoute(spec, yawTarget) {
  if (spec.id === 'A') return [Math.PI, yawTarget];
  if (yawTarget < -100 * DEG) return [Math.PI / 2, yawTarget];
  return [yawTarget];
}

// Hareketleri art arda çalıştır
function chain(motions) {
  const total = motions.reduce((s, m) => s + m.duration, 0);
  return {
    duration: total,
    at(t) {
      let rem = t;
      for (const m of motions) { if (rem <= m.duration) return m.at(rem); rem -= m.duration; }
      const last = motions[motions.length - 1];
      return last.at(last.duration);
    },
  };
}

export class Esp32Depo {
  constructor({ sim, bus, hw }) {
    this.sim = sim; this.bus = bus; this.hw = hw;
    this.arms = {};
    for (const [id, spec] of Object.entries(SPECS)) {
      this.arms[id] = {
        id, spec,
        q: { yaw: spec.home.yaw, shoulder: spec.home.shoulder, elbow: spec.home.elbow },
        grip: new Servo({ angle: spec.home.grip, rateDegPerSec: ARM.grip.ratePerSec, min: 0, max: 1 }),   // oran/s
        ops: [], op: null, motion: null, t: 0, busy: false, target: null,
      };
      hw.setArm(id, { ...this.arms[id].q, grip: spec.home.grip });
    }
    this.zoneOwner = null;                 // tampon bölgesi kilidi: bölgeye giren kolun kimliği
    this._bufRaw = false; this._bufState = false; this._bufSince = 0;
    bus.subscribe('fabrika/depo/komut', (p) => this._onCommand(p));
  }

  _send(topic, payload) {
    this.bus.publish(topic, { kaynak: 'esp32-2', ...payload }, { delay: this.sim.rng.range(...FIRMWARE.mqttLatency) });
  }

  _onCommand({ kol, hedef }) {
    const arm = this.arms[kol];
    if (!arm) return;
    if (arm.busy) { this._send('fabrika/depo/durum', { kol, durum: 'hata', neden: 'mesgul' }); return; }
    const ops = kol === 'A' ? this._planA(arm, hedef) : this._planB(arm, hedef);
    if (!ops) { this._send('fabrika/depo/durum', { kol, durum: 'hata', neden: 'gecersiz_hedef' }); return; }
    arm.busy = true; arm.target = hedef; arm.ops = ops; arm.op = null;
    this._send('fabrika/depo/durum', { kol, durum: 'mesgul', hedef });
  }

  // ---- Görev planları: işlem listeleri
  // turn: yaw'lar sırayla (omuz/dirsek sabit). joint: IK hedefine eklem hareketi. line: tcp doğrusal.
  // q: açık eklem hedefi. grip: tutucu. kontrol: tutuş kontrolü.
  // Bekleme noktası S'ye varış (şu anki tcp noktası `from`): dikey yüksel (carryY) -> dön -> S'nin üstüne gel -> dikey in.
  // Yükselme ve iniş dikeydir: hedefin dışında kalan bekleme noktasından çıkılır, raf hacmine girilmez.
  // lock: hedef tampon bölgesindeyse ilk dikey yükselmeden sonra bölge kilidi alınır (başka kol bölgedeyse beklenir).
  _reach(spec, S, from, lock = false) {
    return [
      { type: 'line', to: { ...from, y: spec.carryY } },
      ...(lock ? [{ type: 'kilit_al' }] : []),
      { type: 'turn', yaws: turnRoute(spec, yawOf(spec, S)) },
      { type: 'joint', to: { ...S, y: spec.carryY } }, { type: 'line', to: S },
    ];
  }

  // Eve dönüş: bekleme noktasından dikey yüksel, (kilit varsa bırak), dön, eve in
  _homeOps(spec, from) {
    return [
      { type: 'line', to: { ...from, y: spec.carryY } }, { type: 'kilit_birak' },
      { type: 'turn', yaws: [spec.home.yaw] }, { type: 'q', to: spec.home },
    ];
  }

  // p: tutuş noktası, d: yatay bekleme mesafesi, from: görev başındaki tcp noktası, lock: tampon bölgesi kilidi.
  // Dönüş: işlemler ve görev sonundaki (geri çekilmiş) bekleme noktası. Kilitli görevde sonda dikey yükselip kilit bırakılır.
  _pick(spec, p, from, d = ARM_TASKS.approach, lock = false) {
    const a = approachOf(spec, p, d), lifted = up(p, ARM_TASKS.lift), back = up(a, ARM_TASKS.lift);
    const tail = lock ? [{ type: 'line', to: { ...back, y: spec.carryY } }, { type: 'kilit_birak' }] : [];
    return {
      end: lock ? { ...back, y: spec.carryY } : back,
      ops: [
        ...this._reach(spec, a, from, lock), { type: 'grip', to: 1 },
        { type: 'line', to: p }, { type: 'grip', to: 0 }, { type: 'kontrol' },
        { type: 'line', to: lifted }, { type: 'line', to: back }, ...tail,
      ],
    };
  }

  _place(spec, p, from, d = ARM_TASKS.approach, lock = false) {
    const a = approachOf(spec, p, d), lifted = up(p, ARM_TASKS.lift), back = up(a, ARM_TASKS.lift);
    const tail = lock ? [{ type: 'line', to: { ...back, y: spec.carryY } }, { type: 'kilit_birak' }] : [];
    return {
      end: lock ? { ...back, y: spec.carryY } : back,
      ops: [
        ...this._reach(spec, back, from, lock), { type: 'line', to: lifted },
        { type: 'line', to: p }, { type: 'grip', to: 1 },
        { type: 'line', to: lifted }, { type: 'line', to: back }, ...tail,
      ],
    };
  }

  _planA(arm, hedef) {
    if (hedef !== 'tampon') return null;
    const home = fk(arm.spec, arm.spec.home).tcp;
    const pick = this._pick(arm.spec, ARM_TASKS.trayPick, home);                                // OK kutusu: bölge dışı
    const place = this._place(arm.spec, ARM_TASKS.bufferSpot, pick.end, ARM_TASKS.approach, true);   // tampon: kilitli
    return [...pick.ops, ...place.ops, ...this._homeOps(arm.spec, place.end)];
  }

  _planB(arm, hedef) {
    const cell = cellPoint(String(hedef));
    if (!cell) return null;
    const home = fk(arm.spec, arm.spec.home).tcp;
    const pick = this._pick(arm.spec, ARM_TASKS.bufferSpot, home, ARM_TASKS.approach, true);     // tampon: kilitli
    const place = this._place(arm.spec, cell, pick.end, rackStandoff(arm.spec, cell));
    return [...pick.ops, ...place.ops, ...this._homeOps(arm.spec, place.end)];
  }

  _fail(arm, neden) {
    // Güvenli sonlandırma: parmakları aç, bulunulan noktadan dikey yüksel, kilidi bırak, eve dön
    const from = fk(arm.spec, arm.q).tcp;
    arm.ops = [{ type: 'grip', to: 1 }, ...this._homeOps(arm.spec, from)];
    arm.op = null; arm.failure = neden;
  }

  _finish(arm) {
    const neden = arm.failure;
    arm.busy = false; arm.failure = null;
    this._send('fabrika/depo/durum', neden ? { kol: arm.id, durum: 'hata', neden } : { kol: arm.id, durum: 'tamam', hedef: arm.target });
  }

  // Bir işlemin hareketi (cur: işlemin başındaki eklem açıları). Hareket gerektirmeyen işlemler için null,
  // planlanamazsa {error}. Test de bunu kullanarak yolları örnekler.
  _motion(spec, op, cur) {
    if (op.type === 'turn') {
      let from = { ...cur };
      const parts = [];
      for (const yaw of op.yaws) { const to = { yaw, shoulder: cur.shoulder, elbow: cur.elbow }; parts.push(planJoint(from, to)); from = to; }
      return chain(parts);
    }
    if (op.type === 'q') return planJoint(cur, op.to);
    if (op.type === 'joint') {
      const q = ik(spec, op.to);
      return q.error ? { error: q.error } : planJoint(cur, q);
    }
    if (op.type === 'line') return planLinear(spec, fk(spec, cur).tcp, op.to);
    return null;
  }

  // Bir işlem başlat
  _begin(arm, op) {
    arm.op = op; arm.t = 0; arm.motion = null;
    const m = this._motion(arm.spec, op, arm.q);
    if (m?.error) return this._fail(arm, m.error);
    arm.motion = m;
    if (op.type === 'grip') arm.grip.setTarget(op.to);
    // kontrol: yarım açıklık geri bildirimi _stepArm'da okunur
  }

  step(dt) {
    for (const arm of Object.values(this.arms)) this._stepArm(arm, dt);
    this._stepBuffer();
  }

  _stepArm(arm, dt) {
    arm.grip.step(dt);
    if (arm.busy && !arm.op) {
      const next = arm.ops.shift();
      if (!next) { this._finish(arm); return; }
      this._begin(arm, next);
    }
    const op = arm.op;
    arm.waiting = false;
    if (op) {
      if (op.type === 'kilit_al') {
        // Tampon bölgesi kilidi: başka kol bölgedeyse bekle (kol bulunduğu yüksek pozda kalır)
        if (this.zoneOwner === null || this.zoneOwner === arm.id) { this.zoneOwner = arm.id; arm.op = null; } else arm.waiting = true;
      } else if (op.type === 'kilit_birak') {
        if (this.zoneOwner === arm.id) this.zoneOwner = null;
        arm.op = null;
      } else if (arm.motion) {
        arm.t += dt;
        arm.q = arm.motion.at(Math.min(arm.t, arm.motion.duration));
        if (arm.t >= arm.motion.duration) arm.op = null;
      } else if (op.type === 'grip') {
        if (arm.grip.settled) arm.op = null;
      } else if (op.type === 'kontrol') {
        // Kapanma tamamlandıktan sonra ürün tutuldu mu? (parmak açıklığı)
        if (this.hw.gripHalf(arm.id) < ARM_TASKS.gripStallHalf) this._fail(arm, 'tutulamadi');
        else {
          arm.op = null;
          // Ürün tutuldu: PC kaynak istasyonun boşaldığını bilsin (OK kutusu / tampon)
          this._send('fabrika/depo/durum', { kol: arm.id, durum: 'mesgul', asama: 'alindi', hedef: arm.target });
        }
      }
    }
    this.hw.setArm(arm.id, { ...arm.q, grip: arm.grip.angle });
  }

  // Tampon plakası IR sensörü: filtreli, kenarda yayınlar
  _stepBuffer() {
    const raw = this.hw.bufferOccupied();
    if (raw !== this._bufRaw) { this._bufRaw = raw; this._bufSince = this.sim.time; }
    if (raw !== this._bufState && (this.sim.time - this._bufSince) * 1000 >= BUFFER_SENSE.debounceMs) {
      this._bufState = raw;
      this._send('fabrika/tampon/durum', { durum: raw ? 'dolu' : 'bos' });
    }
  }
}
