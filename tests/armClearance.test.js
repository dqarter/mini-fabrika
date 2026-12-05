import { describe, expect, it } from 'vitest';
import { ARM, BELT, CONVEYOR, DEFECT_BOX, GOOD_BIN, IR, POCKET, PUSHER, ROOM, WEBCAM } from '../src/config.js';
import { fk } from '../src/core/armKinematics.js';
import { Esp32Arm } from '../src/mock/esp32Arm.js';

// Kol bağlantıları ve tutucu, planlanan tüm yollar boyunca sahne nesnelerine çarpmamalı.
// Bağlantı kesiti: dikey ±0.8, yanal ±1.0 (MK2 kolları ~1.6 cm). Tutucu: açık parmaklar dahil yanal ±(yarım açıklık
// + parmak kalınlığı), dikey ±parmak genişliği/2; parmak uçları tcp'nin yarım parmak boyu ötesindedir.
const LINK = { vert: 0.8, lat: 1.0 };
const GRIP = { vert: ARM.fingers.width / 2, lat: ARM.fingers.openHalf + ARM.fingers.thickness + 0.2 };   // +0.2: tutucu gövdesi parmaklardan geniş
const MARGIN = 0.2;

const box = (name, b) => ({ name, ...b });
const C = CONVEYOR, g = BELT.guide, gy = [C.beltTopY, C.beltTopY + g.height];
const obstacles = [
  box('konveyor', { x: C.x, z: [C.rails.zA[0], C.rails.zB[1]], y: [0, C.beltTopY] }),
  ...g.minusZ.map((x) => box('kilavuz-', { x, z: [C.beltZ[0] - g.thickness, C.beltZ[0]], y: gy })),
  ...g.plusZ.map((x) => box('kilavuz+', { x, z: [C.beltZ[1], C.beltZ[1] + g.thickness], y: gy })),
  box('motor', { x: [C.motor.axisX - C.motor.can.radius, C.motor.axisX + C.motor.can.radius], z: [C.motor.gearbox.z[0], C.motor.cap.z[1]], y: [0, C.motor.axisY + C.motor.can.radius] }),
  box('cep_platform', POCKET.platform),
  box('cep_huni', { x: [POCKET.platform.x[0] - POCKET.funnel.thickness, POCKET.platform.x[1] + POCKET.funnel.thickness], z: POCKET.funnel.z, y: POCKET.funnel.y }),
  box('cep_dayama', POCKET.stop),
  box('ir_direk', IR.post), box('ir_kol_z', IR.armZ), box('ir_kol_x', IR.armX),
  box('itici_kaide', PUSHER.pedestal),
  box('itici_servo', { x: [PUSHER.shaft.x - 1.5, PUSHER.shaft.x + 1.5], z: [PUSHER.pedestal.z[0], PUSHER.shaft.z + 0.6], y: [PUSHER.servoBaseY, PUSHER.servoBaseY + 3.2] }),
  box('webcam', { x: [WEBCAM.base.x - 1.5, WEBCAM.headPos[0] + 1.5], z: [-20, WEBCAM.base.z + 1], y: [0, WEBCAM.headPos[1] + 1.5] }),
  box('bozuk_kutu', DEFECT_BOX),
  ...[[GOOD_BIN.x, [GOOD_BIN.z[0], GOOD_BIN.z[0] + GOOD_BIN.wall]], [GOOD_BIN.x, [GOOD_BIN.z[1] - GOOD_BIN.wall, GOOD_BIN.z[1]]],
    [[GOOD_BIN.x[0], GOOD_BIN.x[0] + GOOD_BIN.wall], GOOD_BIN.z], [[GOOD_BIN.x[1] - GOOD_BIN.wall, GOOD_BIN.x[1]], GOOD_BIN.z]]
    .map(([x, z]) => box('hazne_duvar', { x, z, y: GOOD_BIN.y })),
  box('oda', ROOM.box),
];

function dist(p, b) {
  const dx = Math.max(b.x[0] - p.x, 0, p.x - b.x[1]);
  const dy = Math.max(b.y[0] - p.y, 0, p.y - b.y[1]);
  const dz = Math.max(b.z[0] - p.z, 0, p.z - b.z[1]);
  return Math.hypot(dx, dy, dz);
}

// Bir pozda en kötü pay ve hangi nesneye
function clearance(q) {
  const p = fk(q);
  const f = { x: Math.cos(q.yaw), z: -Math.sin(q.yaw) }, side = { x: Math.sin(q.yaw), z: Math.cos(q.yaw) };
  const tip = { x: p.tcp.x + f.x * ARM.fingers.length / 2, y: p.tcp.y, z: p.tcp.z + f.z * ARM.fingers.length / 2 };
  const segs = [[p.shoulder, p.elbow, LINK], [p.elbow, p.wrist, LINK], [p.wrist, tip, GRIP]];
  let worst = { margin: Infinity, who: '' };
  for (const [a, b, k] of segs) {
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, c = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
      for (const l of [-k.lat, 0, k.lat]) for (const v of [-k.vert, 0, k.vert]) {
        const s = { x: c.x + side.x * l, y: c.y + v, z: c.z + side.z * l };
        for (const o of obstacles) {
          const m = dist(s, o);
          if (m < worst.margin) worst = { margin: m, who: o.name };
        }
      }
    }
  }
  return worst;
}

describe('Kol yolu çarpışma payı', () => {
  it('cep -> hazne görevinin tüm hareketleri sahne nesnelerinden uzak kalır', () => {
    [0, 1, 2, 3].forEach((slot) => {
      let q = { ...ARM.home };
      let worst = { margin: Infinity };
      Esp32Arm.plan(slot).forEach((op, k) => {
        const m = Esp32Arm.motion(op, q);
        if (!m) return;
        for (let i = 0; i <= 30; i++) {
          const c = clearance(m.at((m.duration * i) / 30));
          if (c.margin < worst.margin) worst = { ...c, op: `${k}:${op.type}` };
        }
        q = m.at(m.duration);
      });
      expect(worst.margin, `bırakma noktası ${slot}: ${worst.who} (${worst.op})`).toBeGreaterThan(MARGIN);
    });
  });
});

