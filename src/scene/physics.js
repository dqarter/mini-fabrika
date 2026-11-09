import RAPIER from '@dimforge/rapier3d-compat';
import { BELT, CONVEYOR, FEED, GATES, IR, PHYSICS, PRODUCT, PUSHER, TIMING, WORLD } from '../config.js';
import { chuteTransform } from '../core/geometry.js';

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
  function staticBox({ x, z, y }, friction = PHYSICS.steel.friction, minRule = false) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation(mid(x), mid(y), mid(z)));
    const desc = RAPIER.ColliderDesc.cuboid((x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2)
      .setFriction(friction)
      .setCollisionGroups(groups(G.ENV, G.PRODUCT));
    if (minRule) desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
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
  staticBox({ x: CONVEYOR.x, z: CONVEYOR.beltZ, y: [CONVEYOR.rails.y[1], CONVEYOR.beltTopY] }, 0, true);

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

  // OK çıkış rampası ve OK kutusu (-x tarafı açık: rampa içeri girer)
  chute(GATES.okChute, 'x');
  const ob = GATES.okBox, ow = ob.wall;
  staticBox({ x: ob.x, z: ob.z, y: [0, ow] });
  staticBox({ x: [ob.x[1] - ow, ob.x[1]], z: ob.z, y: ob.y });
  staticBox({ x: ob.x, z: [ob.z[0], ob.z[0] + ow], y: ob.y });
  staticBox({ x: ob.x, z: [ob.z[1] - ow, ob.z[1]], y: ob.y });

  // Hatalı rampası ve hatalı kutusu (-z tarafı açık: bant rayı sınırdır)
  chute(GATES.badChute, 'z');
  const bb = GATES.badBox, bw = bb.wall;
  staticBox({ x: bb.x, z: bb.z, y: [0, bw] });
  staticBox({ x: bb.x, z: [bb.z[1] - bw, bb.z[1]], y: bb.y });
  staticBox({ x: [bb.x[0], bb.x[0] + bw], z: bb.z, y: bb.y });
  staticBox({ x: [bb.x[1] - bw, bb.x[1]], z: bb.z, y: bb.y });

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
  const okGateBody = kinematic({ x: mid(gk.x), y: mid(gk.y), z: mid(gk.closedZ) }, [(gk.x[1] - gk.x[0]) / 2, (gk.y[1] - gk.y[0]) / 2, (gk.closedZ[1] - gk.closedZ[0]) / 2]);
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
      // Sürüş ürün merkezi bant ucuna gelene kadar sürer; sonra ürün rampaya devrilir
      const onBelt = t.x > CONVEYOR.x[0] + 0.5 && t.x < CONVEYOR.x[1]
        && t.z > CONVEYOR.beltZ[0] && t.z < CONVEYOR.beltZ[1]
        && Math.abs(t.y - yRest) < PHYSICS.contactTolerance + hy * 0.3;
      if (!onBelt) continue;
      const v = p.body.linvel();
      p.body.setLinvel({ x: v.x + clamp(beltSpeed - v.x, dvMax), y: v.y, z: v.z + clamp(-v.z, dvMax) }, true);
    }
  }

  const beamOrigin = { x: mid(IR.x), y: IR.beamY, z: IR.posts[0][1] };
  const beamLen = IR.posts[1][0] - IR.posts[0][1];
  const beamRay = new RAPIER.Ray(beamOrigin, { x: 0, y: 0, z: 1 });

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
      place(okGateBody, { x: mid(gk.x), y: mid(gk.y), z: mid(gk.closedZ) + okFrac * gk.openShift }, immediate);
      place(badGateBody, { x: mid(gb.x), y: mid(gb.y), z: mid(gb.restZ) + badFrac * gb.stroke }, immediate);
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
