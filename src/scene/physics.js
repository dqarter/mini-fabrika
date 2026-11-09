import RAPIER from '@dimforge/rapier3d-compat';
import { BELT, BUFFER, BUFFER_SENSE, CONVEYOR, FEED, GATES, IR, PHYSICS, PRODUCT, PUSHER, STORAGE, TIMING, WORLD } from '../config.js';
import { chuteTransform, rackFrame } from '../core/geometry.js';

// Rapier fizik katmanı. Çekirdek bunu bilmez; yalnızca `hw` arayüzü üzerinden bağlanır.
// Çarpışma grupları: ortam, ürün, kinematik küreklerle kapılar
const G = { ENV: 0x0001, PRODUCT: 0x0002, PADDLE: 0x0004 };
const groups = (membership, filter) => (membership << 16) | filter;
const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
const mid = (r) => (r[0] + r[1]) / 2;

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
  world.timestep = TIMING.fixedStep;

  const products = new Set();
  let beltSpeed = 0;

  const [hx, hy, hz] = PRODUCT.size.map((v) => v / 2);
  const productVolume = PRODUCT.size[0] * PRODUCT.size[1] * PRODUCT.size[2];
  const beltMu = (PHYSICS.belt.friction + PHYSICS.product.friction) / 2;   // Rapier birleşik sürtünme (ortalama)

  // ---- Sabit ortam
  // minRule: sürtünmeyi birleştirirken en küçüğü al (bant yüzeyi için sıfır sürtünme gerekir)
  // rule: 'min' | 'max' (varsayılan ortalama)
  function staticBox({ x, z, y }, friction = PHYSICS.steel.friction, rule = null) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation(mid(x), mid(y), mid(z)));
    const desc = RAPIER.ColliderDesc.cuboid((x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2)
      .setFriction(friction)
      .setCollisionGroups(groups(G.ENV, G.PRODUCT));
    const r = rule === true ? 'min' : rule;
    if (r === 'min') desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    if (r === 'max') desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Max);
    world.createCollider(desc, body);
    return body;
  }

  // Eğimli plaka. axis 'x': x boyunca iner, 'z': z boyunca iner. Üst yüzey (a,topY)->(b,bottomY) doğrusundan geçer.
  function chute(spec, axis) {
    const { pos, quat, size } = chuteTransform(spec, axis);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z).setRotation(quat));
    world.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setFriction(PHYSICS.steel.friction)
      .setCollisionGroups(groups(G.ENV, G.PRODUCT)), body);
  }

  staticBox({ x: WORLD.x, z: WORLD.z, y: WORLD.y }, PHYSICS.board.friction);
  // Bant yüzeyi: sürtünme sıfır; bant sürüşünü aşağıdaki kuvvet modeli yapar
  // Ana bant ile OK çıkış bandı tek sürekli kutudur: iki ayrı kutunun birleşim köşesi ürünü "hayalet çarpışmayla" durduruyordu.
  staticBox({ x: [CONVEYOR.x[0], GATES.outConveyor.x[1]], z: CONVEYOR.beltZ, y: [CONVEYOR.rails.y[1], CONVEYOR.beltTopY] }, 0, true);

  // Magazin kaidesi, rampa, duvarlar, arka tutucu
  const mg = FEED.magazine, w = mg.wall;
  staticBox({ x: mg.x, z: mg.z, y: [0, mg.floorY] });
  staticBox({ x: FEED.ramp.x, z: FEED.ramp.z, y: FEED.ramp.y });
  staticBox({ x: mg.x, z: [mg.z[0], mg.z[0] + w], y: [mg.floorY, mg.y[1]] });
  staticBox({ x: mg.x, z: [mg.z[1] - w, mg.z[1]], y: [mg.floorY, mg.y[1]] });
  staticBox({ x: [mg.x[0], mg.x[0] + w], z: mg.z, y: [mg.floorY, mg.y[1]] });
  staticBox({ x: [mg.x[1] - w, mg.x[1]], z: mg.z, y: [mg.floorY + mg.slotHeight, mg.y[1]] });
  staticBox({ x: mg.backGuide.x, z: mg.backGuide.z, y: [mg.floorY + mg.slotHeight, mg.y[1]] });

  // Bant yan kılavuzları (parçalı: hatalı itici boşluğu açık)
  const g = BELT.guide;
  for (const xs of g.segments) {
    staticBox({ x: xs, z: [CONVEYOR.beltZ[0] - g.thickness, CONVEYOR.beltZ[0]], y: [CONVEYOR.beltTopY, CONVEYOR.beltTopY + g.height] });
    staticBox({ x: xs, z: [CONVEYOR.beltZ[1], CONVEYOR.beltZ[1] + g.thickness], y: [CONVEYOR.beltTopY, CONVEYOR.beltTopY + g.height] });
  }

  // OK çıkış bandı (ana bandın devamı; sürtünme sıfır, sürüş kuvvet modeliyle), kılavuzları, tampon çubuğu, arka duvar
  const oc = GATES.outConveyor, ob = GATES.okBox;
  staticBox({ x: oc.x, z: [oc.z[0] - oc.guideThickness, oc.z[0]], y: [oc.topY, oc.topY + BELT.guide.height] });   // -z kılavuz (yüksek)
  staticBox({ x: oc.x, z: [oc.z[1], oc.z[1] + oc.guideThickness], y: [oc.topY, oc.topY + oc.lowGuide] });          // +z alçak kılavuz
  staticBox({ x: ob.catch.x, z: oc.z, y: ob.catch.y });                                    // tampon çubuğu: ürünü tutuş mesafesinde durdurur
  staticBox({ x: ob.endWall.x, z: ob.z, y: ob.endWall.y });                                // arka duvar

  // Hatalı rampası ve hatalı kutusu (-z tarafı açık: bant rayı sınırdır)
  chute(GATES.badChute, 'z');
  const bb = GATES.badBox, bw = bb.wall;
  staticBox({ x: bb.x, z: bb.z, y: [0, bw] });
  staticBox({ x: bb.x, z: [bb.z[1] - bw, bb.z[1]], y: bb.y });
  staticBox({ x: [bb.x[0], bb.x[0] + bw], z: bb.z, y: bb.y });
  staticBox({ x: [bb.x[1] - bw, bb.x[1]], z: bb.z, y: bb.y });

  // Tampon plakası (iki kat) ve ürün yerini sabitleyen köşe kılavuzları (L şekli)
  staticBox({ x: BUFFER.lower.x, z: BUFFER.lower.z, y: BUFFER.lower.y });
  staticBox({ x: BUFFER.upper.x, z: BUFFER.upper.z, y: BUFFER.upper.y });
  {
    const r = BUFFER.upper.recess, [gl, gh, gt] = BUFFER.guideSize, gy = BUFFER.upper.y[1];
    const around = (c, w) => [c - w / 2, c + w / 2];          // merkez ve genişlikten aralık
    for (const [x, z, sx, sz] of [[r.x[0], r.z[0], 1, 1], [r.x[1], r.z[0], -1, 1], [r.x[0], r.z[1], 1, -1], [r.x[1], r.z[1], -1, -1]]) {
      // buffer.js ile aynı iki kol: x boyunca uzanan ve z boyunca uzanan; ürün alanının dışında kalır
      staticBox({ x: around(x + sx * (gl / 2 - 0.1), gl), z: around(z - sz * gt / 2, gt), y: [gy, gy + gh] });
      staticBox({ x: around(x - sx * gt / 2, gt), z: around(z + sz * (gl / 2 - 0.1), gl), y: [gy, gy + gh] });
    }
  }

  // Raflar (tabana dönük): taban, tablalar, dikmeler, arka çıtalar. Kutular raf yerel çerçevesinde tanımlı ve
  // raf rot'u kadar döndürülmüş dünya kutuları olarak eklenir.
  function rotBox(frame, { x, z, y }) {
    const lc = { x: mid(x), z: mid(z) };
    const wc = frame.toWorld(lc.x, lc.z);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation(wc.x, mid(y), wc.z).setRotation({ x: 0, y: Math.sin(frame.rot / 2), z: 0, w: Math.cos(frame.rot / 2) }));
    world.createCollider(RAPIER.ColliderDesc.cuboid((x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2)
      .setFriction(PHYSICS.steel.friction).setCollisionGroups(groups(G.ENV, G.PRODUCT)), body);
  }
  for (const rk of STORAGE.racks) {
    const f = rackFrame(rk), ps = STORAGE.postSize;
    const x = [-f.hw, f.hw], z = [-f.hd, f.hd];
    rotBox(f, { x, z, y: [0, STORAGE.baseHeight] });
    for (const top of STORAGE.shelfTops) {
      rotBox(f, { x, z, y: [top - STORAGE.shelfThickness, top] });
      rotBox(f, { x: [x[0] + ps, x[1] - ps], z: [z[1] - STORAGE.backPanelThickness, z[1]], y: [top, top + 1.3] });
    }
    const topY = STORAGE.shelfTops[STORAGE.shelfTops.length - 1] + 1.2;
    for (const [px, pz] of [[x[0], z[0]], [x[1] - ps, z[0]], [x[0], z[1] - ps], [x[1] - ps, z[1] - ps]])
      rotBox(f, { x: [px, px + ps], z: [pz, pz + ps], y: [STORAGE.baseHeight, topY] });
  }

  // ---- Kinematik gövdeler: itici kürek (magazin), OK kapısı, hatalı küreği
  function kinematic(center, half) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(center.x, center.y, center.z));
    world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setFriction(PHYSICS.steel.friction)
      .setCollisionGroups(groups(G.PADDLE, G.PRODUCT)), body);
    return body;
  }
  const pd = PUSHER.paddle;
  const pusherBody = kinematic({ x: PUSHER.shaft.x, y: pd.y0 + pd.height / 2, z: mid(pd.z) }, [pd.length / 2, pd.height / 2, (pd.z[1] - pd.z[0]) / 2]);
  const gk = GATES.ok, gb = GATES.bad;
  const okGateBody = kinematic({ x: gk.hinge[0], y: mid(gk.y), z: gk.hinge[1] + gk.length / 2 }, [gk.thickness / 2, (gk.y[1] - gk.y[0]) / 2, gk.length / 2]);
  const badGateBody = kinematic({ x: mid(gb.x), y: mid(gb.y), z: mid(gb.restZ) }, [(gb.x[1] - gb.x[0]) / 2, (gb.y[1] - gb.y[0]) / 2, (gb.restZ[1] - gb.restZ[0]) / 2]);

  // ---- Ürünler
  function addProduct(x, y, z, { yaw = 0 } = {}) {
    const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z).setRotation(q)
      .setLinearDamping(PHYSICS.product.linearDamping).setAngularDamping(PHYSICS.product.angularDamping)
      .setCcdEnabled(PHYSICS.ccd).setCanSleep(false));
    const collider = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setDensity(PHYSICS.product.massG / productVolume)
      .setFriction(PHYSICS.product.friction).setRestitution(PHYSICS.product.restitution)
      .setCollisionGroups(groups(G.PRODUCT, G.ENV | G.PRODUCT | G.PADDLE)), body);
    const rec = { body, collider };
    products.add(rec);
    return rec;
  }
  function removeProduct(rec) {
    world.removeRigidBody(rec.body);
    products.delete(rec);
  }

  // Bant üzerindeki ürüne sürtünme kuvveti (Coulomb): hız farkını sürtünme sınırı kadar kapatır
  function driveBelt(dt) {
    const dvMax = beltMu * Math.abs(PHYSICS.gravity) * dt;
    const yRest = CONVEYOR.beltTopY + hy;
    for (const p of products) {
      const t = p.body.translation();
      // Ana bant ve OK çıkış bandı (aynı hızda sürülür; ürün çıkış bandına geçtikçe taşınmaya devam eder)
      const oc = GATES.outConveyor;
      const onMain = t.x > CONVEYOR.x[0] + 0.5 && t.x < CONVEYOR.x[1] && t.z > CONVEYOR.beltZ[0] && t.z < CONVEYOR.beltZ[1];
      const onOut = t.x >= CONVEYOR.x[1] && t.x < oc.x[1] + 1.5 && t.z > oc.z[0] && t.z < oc.z[1];
      const onBelt = (onMain || onOut) && Math.abs(t.y - yRest) < PHYSICS.contactTolerance + hy * 0.3;
      if (!onBelt) continue;
      const v = p.body.linvel();
      p.body.setLinvel({ x: v.x + clamp(beltSpeed - v.x, dvMax), y: v.y, z: v.z + clamp(-v.z, dvMax) }, true);
    }
  }

  const beamOrigin = { x: mid(IR.x), y: IR.beamY, z: IR.posts[0][1] };
  const beamLen = IR.posts[1][0] - IR.posts[0][1];
  const beamRay = new RAPIER.Ray(beamOrigin, { x: 0, y: 0, z: 1 });

  // Tampon plakasında ürün var mı (IR sensörü: plaka merkezinin üstü)
  const [bcx, bcz] = BUFFER.center;
  function bufferOccupied() {
    for (const p of products) {
      const t = p.body.translation();
      if (Math.abs(t.x - bcx) < BUFFER_SENSE.radius && Math.abs(t.z - bcz) < BUFFER_SENSE.radius
        && t.y > BUFFER.spot.y && t.y < BUFFER.spot.y + BUFFER_SENSE.height) return true;
    }
    return false;
  }

  const place = (body, p, immediate) => (immediate ? body.setTranslation(p, true) : body.setNextKinematicTranslation(p));
  return {
    world,
    products,
    addProduct,
    removeProduct,
    setBeltSpeed(v) { beltSpeed = v; },
    // x: kızak ekseni; çubuğun merkezi ön yüz ofsetine göre geride. immediate: ilk konumlandırmada ışınlama
    setPaddleX(x, immediate = false) {
      place(pusherBody, { x: x + pd.frontOffset - pd.length / 2, y: pd.y0 + pd.height / 2, z: mid(pd.z) }, immediate);
    },
    // Kapılar: 0 = kapalı/dinlenme, 1 = tam açık/itilmiş
    setGates(okFrac, badFrac, immediate = false) {
      // OK kanadı menteşe etrafında döner: eksen yönü (sin a, 0, cos a), merkez menteşeden yarım boy ileride
      const a = okFrac * gk.openRad;
      place(okGateBody, { x: gk.hinge[0] + Math.sin(a) * gk.length / 2, y: mid(gk.y), z: gk.hinge[1] + Math.cos(a) * gk.length / 2 }, immediate);
      const q = { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) };
      if (immediate) okGateBody.setRotation(q, true); else okGateBody.setNextKinematicRotation(q);
      place(badGateBody, { x: mid(gb.x), y: mid(gb.y), z: mid(gb.restZ) + badFrac * gb.stroke }, immediate);
    },
    bufferOccupied,
    // Tutma: ürün kinematik olur ve tutucu konumunu izler; bırakınca yeniden dinamik olur.
    holdProduct(rec) { rec.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); rec.held = true; },
    setHeldPose(rec, p, q) {
      rec.body.setNextKinematicTranslation(p);
      rec.body.setNextKinematicRotation(q);
    },
    releaseProduct(rec) {
      rec.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      rec.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rec.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      rec.held = false;
    },
    // Noktaya en yakın (tutulmayan) ürün ve mesafesi
    nearestProduct(p, maxDist) {
      let best = null, bd = maxDist;
      for (const rec of products) {
        if (rec.held) continue;
        const t = rec.body.translation();
        const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);
        if (d < bd) { bd = d; best = rec; }
      }
      return best;
    },
    // IR ışını: verici -> alıcı arasında ürün var mı (ham okuma)
    irBlocked() {
      return world.castRay(beamRay, beamLen, true, undefined, groups(0xffff, G.PRODUCT)) !== null;
    },
    step(dt) {
      driveBelt(dt);
      world.step();
    },
  };
}
