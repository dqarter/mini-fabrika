import RAPIER from '@dimforge/rapier3d-compat';
import { BELT, CONVEYOR, DEFECT_BOX, GOOD_BIN, IR, PHYSICS, POCKET, PRODUCT, PUSHER, TIMING, WORLD } from '../config.js';

// Rapier fizik katmanı. Çekirdek bunu bilmez; yalnızca `hw` arayüzü üzerinden bağlanır.
// Çarpışma grupları: ortam, ürün, kinematik itici kürek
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

  // ---- Sabit ortam. zeroFriction: bant yüzeyi (sürüşü aşağıdaki kuvvet modeli yapar)
  function staticBox({ x, z, y }, friction = PHYSICS.steel.friction, zeroFriction = false) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(mid(x), mid(y), mid(z)));
    const desc = RAPIER.ColliderDesc.cuboid((x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2)
      .setFriction(zeroFriction ? 0 : friction)
      .setCollisionGroups(groups(G.ENV, G.PRODUCT));
    if (zeroFriction) desc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    world.createCollider(desc, body);
  }

  // Kutu: taban + dört duvar. lowWestY: -x duvarının yüksekliği (verilirse)
  function openBox(b, lowWestY = null) {
    const w = b.wall;
    staticBox({ x: b.x, z: b.z, y: [0, w] });
    staticBox({ x: b.x, z: [b.z[0], b.z[0] + w], y: b.y });
    staticBox({ x: b.x, z: [b.z[1] - w, b.z[1]], y: b.y });
    staticBox({ x: [b.x[0], b.x[0] + w], z: b.z, y: [0, lowWestY ?? b.y[1]] });
    staticBox({ x: [b.x[1] - w, b.x[1]], z: b.z, y: b.y });
  }

  staticBox({ x: WORLD.x, z: WORLD.z, y: WORLD.y }, PHYSICS.board.friction);
  staticBox({ x: CONVEYOR.x, z: CONVEYOR.beltZ, y: [CONVEYOR.rails.y[1], CONVEYOR.beltTopY] }, 0, true);

  // Bant yan kılavuzları (parçalı: itici ve cep boşlukları açık)
  const g = BELT.guide, gy = [CONVEYOR.beltTopY, CONVEYOR.beltTopY + g.height];
  for (const xs of g.minusZ) staticBox({ x: xs, z: [CONVEYOR.beltZ[0] - g.thickness, CONVEYOR.beltZ[0]], y: gy });
  for (const xs of g.plusZ) staticBox({ x: xs, z: [CONVEYOR.beltZ[1], CONVEYOR.beltZ[1] + g.thickness], y: gy });

  // Alma cebi: platform (bant hizasında), huni duvarları, alçak arka dayama
  const pk = POCKET, ft = pk.funnel.thickness;
  staticBox(pk.platform);
  staticBox({ x: [pk.platform.x[0] - ft, pk.platform.x[0]], z: pk.funnel.z, y: pk.funnel.y });
  staticBox({ x: [pk.platform.x[1], pk.platform.x[1] + ft], z: pk.funnel.z, y: pk.funnel.y });
  staticBox(pk.stop);

  openBox(DEFECT_BOX, DEFECT_BOX.lowWallY);
  openBox(GOOD_BIN);

  // ---- İtici kürek (kinematik)
  const pd = PUSHER.paddle;
  const paddleBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(PUSHER.shaft.x, mid(pd.y), PUSHER.shaft.z));
  world.createCollider(RAPIER.ColliderDesc.cuboid(pd.width / 2, (pd.y[1] - pd.y[0]) / 2, pd.depth / 2)
    .setFriction(PHYSICS.steel.friction).setCollisionGroups(groups(G.PADDLE, G.PRODUCT)), paddleBody);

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
  const yRest = CONVEYOR.beltTopY + hy;
  function driveBelt(dt) {
    const dvMax = beltMu * Math.abs(PHYSICS.gravity) * dt;
    for (const p of products) {
      if (p.held) continue;
      const t = p.body.translation();
      const onBelt = t.x > CONVEYOR.x[0] + 0.5 && t.x < CONVEYOR.x[1] && t.z > CONVEYOR.beltZ[0] && t.z < CONVEYOR.beltZ[1]
        && Math.abs(t.y - yRest) < PHYSICS.contactTolerance + hy * 0.3;
      if (!onBelt) continue;
      const v = p.body.linvel();
      p.body.setLinvel({ x: v.x + clamp(beltSpeed - v.x, dvMax), y: v.y, z: v.z + clamp(-v.z, dvMax) }, true);
    }
  }

  // İstasyon IR'ı: yukarıdan aşağı ışın (yansımalı sensör, ürünün üst yüzünü görür)
  const beamRay = new RAPIER.Ray({ x: IR.x, y: IR.rayTop, z: CONVEYOR.lineZ }, { x: 0, y: -1, z: 0 });
  const beamLen = IR.rayTop - IR.rayBottom;

  // Cep IR'ı: ürün merkezi cep bölgesinde mi (tutulan ürün sayılmaz)
  function pocketOccupied() {
    const [cx, cz] = POCKET.center, s = POCKET.sense;
    for (const p of products) {
      if (p.held) continue;
      const t = p.body.translation();
      if (Math.abs(t.x - cx) < s.radius && Math.abs(t.z - cz) < s.radius && t.y > CONVEYOR.beltTopY && t.y < s.yMax) return true;
    }
    return false;
  }

  return {
    world,
    products,
    addProduct,
    removeProduct,
    setBeltSpeed(v) { beltSpeed = v; },
    // zPin: kızak pimi (kürek ortası). immediate: ilk konumlandırmada ışınlama
    setPaddleZ(zPin, immediate = false) {
      const p = { x: PUSHER.shaft.x, y: mid(pd.y), z: zPin };
      if (immediate) paddleBody.setTranslation(p, true); else paddleBody.setNextKinematicTranslation(p);
    },
    pocketOccupied,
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
    // Noktaya en yakın (tutulmayan) ürün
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
    irBlocked() {
      return world.castRay(beamRay, beamLen, true, undefined, groups(0xffff, G.PRODUCT)) !== null;
    },
    step(dt) {
      driveBelt(dt);
      world.step();
    },
  };
}
