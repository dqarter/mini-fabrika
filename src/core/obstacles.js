import { ARM_A, ARM_B, BELT, BUFFER, ENERGY_FIRE, GATES, SERVER, STORAGE } from '../config.js';
import { rackFrame } from './geometry.js';

// Kol bağlantılarının çarpabileceği sahne engelleri (eksen hizalı kutular). Fizik motoru kolları simüle
// etmediği için planlanan yolların doğrulamasında kullanılır. name: hata mesajı için ad.
const box = (name, x, z, y) => ({ name, x, z, y });

export function sceneObstacles() {
  const out = [];
  const ob = GATES.okBox, ok = GATES.ok, bb = GATES.badBox;
  // OK çıkış bandı gövdesi, kılavuzlar, tampon çubuğu, arka duvar; kapı kanadı (kapalı ve açık konum) ve servo kaidesi
  const oc = GATES.outConveyor;
  out.push(box('ok_cikis_bandi', [oc.x[0], ob.x[1]], ob.z, [0, oc.topY]));
  out.push(box('ok_kilavuz_-z', oc.x, [oc.z[0] - oc.guideThickness, oc.z[0]], [oc.topY, oc.topY + BELT.guide.height]));
  out.push(box('ok_kilavuz_+z', oc.x, [oc.z[1], oc.z[1] + oc.guideThickness], [oc.topY, oc.topY + oc.lowGuide]));
  out.push(box('ok_tampon_cubugu', ob.catch.x, oc.z, ob.catch.y));
  out.push(box('ok_arka_duvar', ob.endWall.x, ob.z, ob.endWall.y));
  out.push(box('ok_kapi_kanadi_kapali', [ok.hinge[0] - ok.thickness / 2, ok.hinge[0] + ok.thickness / 2], [ok.hinge[1], ok.hinge[1] + ok.length], ok.y));
  out.push(box('ok_kapi_kanadi_acik', [ok.hinge[0], ok.hinge[0] + ok.length], [ok.hinge[1] - ok.thickness / 2, ok.hinge[1] + ok.thickness / 2], ok.y));
  out.push(box('ok_kapi_servo', ok.mount.x, ok.mount.z, ok.mount.y));
  out.push(box('bant_sonu', [12, 15], [-19, -15], [0, 3.2]));
  // Hatalı tarafı
  out.push(box('hatali_kutusu', bb.x, bb.z, bb.y));
  out.push(box('hatali_servo_dikme', GATES.badMount.column.x, GATES.badMount.column.z, GATES.badMount.column.y));
  out.push(box('hatali_servo', GATES.badMount.servo.x, GATES.badMount.servo.z, GATES.badMount.servo.y));
  // Enerji, server ve tampon plakası
  out.push(box('enerji_govde', ENERGY_FIRE.body.x, ENERGY_FIRE.body.z, [0, 7.5]));
  out.push(box('server_govde', SERVER.box.x, SERVER.box.z, [0, 7.9]));
  out.push(box('tampon_plaka', BUFFER.lower.x, BUFFER.lower.z, [0, BUFFER.upper.y[1]]));
  // Raflar (döndürülmüş): kutular raf yerel çerçevesinde; `frame` ile dünya noktası yerele çevrilir
  const ps = STORAGE.postSize, topY = STORAGE.shelfTops[STORAGE.shelfTops.length - 1] + 1.2;
  for (const rk of STORAGE.racks) {
    const frame = rackFrame(rk);
    const x = [-frame.hw, frame.hw], z = [-frame.hd, frame.hd];
    const add = (name, bx, bz, by) => out.push({ ...box(name, bx, bz, by), frame });
    add(`raf${rk.id}_taban`, x, z, [0, STORAGE.baseHeight]);
    STORAGE.shelfTops.forEach((top, i) => {
      add(`raf${rk.id}_tabla${i + 1}`, x, z, [top - STORAGE.shelfThickness, top]);
      add(`raf${rk.id}_arka${i + 1}`, [x[0] + ps, x[1] - ps], [z[1] - STORAGE.backPanelThickness, z[1]], [top, top + 1.3]);
    });
    for (const [px, pz] of [[x[0], z[0]], [x[1] - ps, z[0]], [x[0], z[1] - ps], [x[1] - ps, z[1] - ps]])
      add(`raf${rk.id}_dikme`, [px, px + ps], [pz, pz + ps], [STORAGE.baseHeight, topY]);
  }
  // Diğer kolun gövdesi (taban silindiri)
  for (const [id, spec] of [['A', ARM_A], ['B', ARM_B]]) out.push(box(`kol${id}_taban`, [spec.base[0] - 2.2, spec.base[0] + 2.2], [spec.base[1] - 2.2, spec.base[1] + 2.2], [0, 3.5]));
  return out;
}
