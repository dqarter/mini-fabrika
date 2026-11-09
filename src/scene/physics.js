import RAPIER from '@dimforge/rapier3d-compat';
import { BELT, CONVEYOR, FEED, IR, LINE, PHYSICS, PRODUCT, PUSHER, TIMING, WORLD } from '../config.js';

// Rapier fizik katmanı. Çekirdek bunu bilmez; yalnızca `hw` arayüzü üzerinden bağlanır.
// Çarpışma grupları: ortam, ürün, itici kürek
const G = { ENV: 0x0001, PRODUCT: 0x0002, PADDLE: 0x0004 };
const groups = (membership, filter) => (membership << 16) | filter;

const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
  world.timestep = TIMING.fixedStep;

  const products = new Set();
  let beltSpeed = 0;
  let paddleBody = null;

  const [hx, hy, hz] = PRODUCT.size.map((v) => v / 2);
  const productVolume = PRODUCT.size[0] * PRODUCT.size[1] * PRODUCT.size[2];
  const beltMu = (PHYSICS.belt.friction + PHYSICS.product.friction) / 2;   // Rapier birleşik sürtünme (ortalama)

  // Sabit kutu ({x:[a,b], z:[a,b], y:[a,b]}), friction ile
  // minRule: sürtünmeyi birleştirirken en küçüğü al (bant yüzeyi için sıfır sürtünme gerekir)
  function staticBox({ x, z, y }, friction = PHYSICS.steel.friction, minRule = false) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2));
    const desc = RAPIER.ColliderDesc.cuboid((x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2)
      .setFriction(friction)
      .setCollisionGroups(groups(G.ENV, G.PRODUCT));
    if (minRule) desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    world.createCollider(desc, body);
    return body;
  }

  // ---- Sabit ortam
  staticBox({ x: WORLD.x, z: WORLD.z, y: WORLD.y }, PHYSICS.board.friction);
  // Bant yüzeyi: sürtünme sıfır; bant sürüşünü aşağıdaki kuvvet modeli yapar
  staticBox({ x: CONVEYOR.x, z: CONVEYOR.beltZ, y: [CONVEYOR.rails.y[1], CONVEYOR.beltTopY] }, 0, true);
  // Magazin kaidesi, rampa, duvarlar
  const mg = FEED.magazine, w = mg.wall;
  staticBox({ x: mg.x, z: mg.z, y: [0, mg.floorY] });
  staticBox({ x: FEED.ramp.x, z: FEED.ramp.z, y: FEED.ramp.y });
  staticBox({ x: mg.x, z: [mg.z[0], mg.z[0] + w], y: [mg.floorY, mg.y[1]] });
  staticBox({ x: mg.x, z: [mg.z[1] - w, mg.z[1]], y: [mg.floorY, mg.y[1]] });
  staticBox({ x: [mg.x[0], mg.x[0] + w], z: mg.z, y: [mg.floorY, mg.y[1]] });
  staticBox({ x: [mg.x[1] - w, mg.x[1]], z: mg.z, y: [mg.floorY + mg.slotHeight, mg.y[1]] });
  staticBox({ x: mg.backGuide.x, z: mg.backGuide.z, y: [mg.floorY + mg.slotHeight, mg.y[1]] });
  // Bant yan kılavuzları
  const g = BELT.guide;
  staticBox({ x: g.xs, z: [CONVEYOR.beltZ[0] - g.thickness, CONVEYOR.beltZ[0]], y: [CONVEYOR.beltTopY, CONVEYOR.beltTopY + g.height] });
  staticBox({ x: g.xs, z: [CONVEYOR.beltZ[1], CONVEYOR.beltZ[1] + g.thickness], y: [CONVEYOR.beltTopY, CONVEYOR.beltTopY + g.height] });
  // Geçici bant sonu durdurucu (kapılar Aşama 4'te gelene kadar)
  staticBox(LINE.endStop);

  // ---- İtici kürek (kinematik)
  {
    const pd = PUSHER.paddle;
    const x0 = PUSHER.shaft.x;                                  // başlangıç, ilk setPaddleX'te güncellenir
    paddleBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(x0, pd.y0 + pd.height / 2, (pd.z[0] + pd.z[1]) / 2));
    world.createCollider(RAPIER.ColliderDesc.cuboid(pd.length / 2, pd.height / 2, (pd.z[1] - pd.z[0]) / 2)
      .setFriction(PHYSICS.steel.friction)
      .setCollisionGroups(groups(G.PADDLE, G.PRODUCT)), paddleBody);
  }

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
      const onBelt = t.x > CONVEYOR.x[0] + 0.5 && t.x < CONVEYOR.x[1] - 0.5
        && t.z > CONVEYOR.beltZ[0] && t.z < CONVEYOR.beltZ[1]
        && Math.abs(t.y - yRest) < PHYSICS.contactTolerance + hy * 0.3;
      if (!onBelt) continue;
      const v = p.body.linvel();
      p.body.setLinvel({ x: v.x + clamp(beltSpeed - v.x, dvMax), y: v.y, z: v.z + clamp(-v.z, dvMax) }, true);
    }
  }

  const beamOrigin = { x: (IR.x[0] + IR.x[1]) / 2, y: IR.beamY, z: IR.posts[0][1] };
  const beamLen = IR.posts[1][0] - IR.posts[0][1];
  const beamRay = new RAPIER.Ray(beamOrigin, { x: 0, y: 0, z: 1 });

  return {
    world,
    products,
    addProduct,
    removeProduct,
    setBeltSpeed(v) { beltSpeed = v; },
    // x: kızak ekseni; çubuğun merkezi ön yüz ofsetine göre geride
    // immediate: ilk konumlandırmada ışınlama (hız türetmesin)
    setPaddleX(x, immediate = false) {
      const p = { x: x + PUSHER.paddle.frontOffset - PUSHER.paddle.length / 2, y: PUSHER.paddle.y0 + PUSHER.paddle.height / 2, z: (PUSHER.paddle.z[0] + PUSHER.paddle.z[1]) / 2 };
      if (immediate) paddleBody.setTranslation(p, true); else paddleBody.setNextKinematicTranslation(p);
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
