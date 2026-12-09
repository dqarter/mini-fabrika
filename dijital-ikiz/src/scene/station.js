import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * İstasyon bileşenleri:
 * 1. İstasyon hizalama çizgisi (x = -5, z = -14)
 * 2. Konsol direkli yansımalı IR20 (x = -5, z = -14, y = 9; direk x[-1.6, -0.8], z[-19.4, -18.6], y[0, 10])
 * 3. Krank-kayar itici servo ve kürek (x[-6, -4], z[-19.6, -16.2], y[0, 8.5])
 * 4. V ağızlı alma cebi (x[-7.2, -2.8], z[-12, -6.7], y[2, 3.5]) ve cep IR20 (-2.2, 3, -8.8)
 * 5. Webcam direği ve kamerası (x[-11, -9], z[-19, -18], y[0, 17.5])
 */
export function createStation(materials) {
  const d = MAKET_STYLE.dims;

  // 1. İstasyon referans çizgisi (bant üstünde ince sarı işaret)
  const st = LAYOUT_2A4.station;
  const conv = LAYOUT_2A4.conveyor;
  const stationGroup = new THREE.Group();
  stationGroup.name = 'stationMarker';
  const halfStripe = d.stationStripeWidth * 0.5;
  const stripe = createBoxFromBounds(
    [st.x - halfStripe, st.x + halfStripe],
    [conv.beltTopY, conv.beltTopY + d.stationStripeHeight],
    conv.beltZ,
    materials.stationStripe,
    'stationLine',
  );
  stationGroup.add(stripe);

  // 2. İstasyon IR20 ve konsol direği
  const ir = LAYOUT_2A4.stationIr;
  const stationIrGroup = new THREE.Group();
  stationIrGroup.name = 'stationIr';

  const irPost = createBoxFromBounds(
    ir.post.x,
    ir.post.y,
    ir.post.z,
    materials.plaDark,
    'irPost',
  );
  stationIrGroup.add(irPost);

  const postCenterX = (ir.post.x[0] + ir.post.x[1]) * 0.5;
  const postCenterZ = (ir.post.z[0] + ir.post.z[1]) * 0.5;
  const armTopY = ir.post.y[1];
  const armBottomY = armTopY - d.irArmThickness;

  // Direkten z = -14 hizasına uzanan kol ve x = -5 noktasına dönen dirsek
  const armZ = createBoxFromBounds(
    [postCenterX - d.irArmThickness * 0.5, postCenterX + d.irArmThickness * 0.5],
    [armBottomY, armTopY],
    [postCenterZ, ir.z + d.irArmThickness * 0.5],
    materials.plaDark,
    'irArmZ',
  );
  const armX = createBoxFromBounds(
    [ir.x - d.irArmThickness * 0.5, postCenterX + d.irArmThickness * 0.5],
    [armBottomY, armTopY],
    [ir.z - d.irArmThickness * 0.5, ir.z + d.irArmThickness * 0.5],
    materials.plaDark,
    'irArmX',
  );
  stationIrGroup.add(armZ, armX);

  // IR20 sensör kartı (aşağı bakar, y = 9 hizasında)
  const mod = d.irModuleSize;
  const irPcb = createBoxFromBounds(
    [ir.x - mod.x * 0.5, ir.x + mod.x * 0.5],
    [ir.y, ir.y + mod.y],
    [ir.z - mod.z * 0.5, ir.z + mod.z * 0.5],
    materials.pcbBlue,
    'ir20Pcb',
  );
  const eyeGeo = new THREE.CylinderGeometry(d.irEyeRadius, d.irEyeRadius, d.irEyeLength, d.rollerSegments);
  const eye1 = new THREE.Mesh(eyeGeo, materials.servoBlack);
  eye1.position.set(ir.x - d.irEyeRadius * 1.4, ir.y - d.irEyeLength * 0.4, ir.z);
  const eye2 = new THREE.Mesh(eyeGeo, materials.plaLight);
  eye2.position.set(ir.x + d.irEyeRadius * 1.4, ir.y - d.irEyeLength * 0.4, ir.z);

  // IR20 kartı üstünde yeşil algılama LED'i ve aşağı inen ince IR ışın çizgisi
  const irLedGeo = new THREE.SphereGeometry(d.irStatusLedRadius, d.rollerSegments, d.rollerSegments);
  const irStatusLed = new THREE.Mesh(irLedGeo, materials.irStatusLed);
  irStatusLed.position.set(ir.x, ir.y + mod.y + d.irStatusLedRadius * 0.4, ir.z - mod.z * 0.25);

  const beamHeight = ir.y - conv.beltTopY;
  const beamGeo = new THREE.CylinderGeometry(d.irBeamRadius, d.irBeamRadius, beamHeight, 12);
  const irBeamMesh = new THREE.Mesh(beamGeo, materials.irBeam);
  irBeamMesh.position.set(ir.x, conv.beltTopY + beamHeight * 0.5, ir.z);

  stationIrGroup.add(irPcb, eye1, eye2, irStatusLed, irBeamMesh);

  function setStationIrActive(active) {
    const c = MAKET_STYLE.colors;
    materials.irStatusLed.color.setHex(active ? c.irLedOn : c.irLedOff);
    materials.irStatusLed.emissive.setHex(active ? c.irLedOn : 0x000000);
    materials.irStatusLed.emissiveIntensity = active ? 0.8 : 0;
    materials.irBeam.opacity = active ? d.irBeamActiveOpacity : d.irBeamIdleOpacity;
  }

  // 3. İtici (SG90/MG90S + krank-kayar + kürek)
  const p = LAYOUT_2A4.pusher;
  const pusherGroup = new THREE.Group();
  pusherGroup.name = 'pusher';

  const centerX = (p.x[0] + p.x[1]) * 0.5;

  // Kaide kulesi: x[-6, -4], z[-19.6, -17.0], y[0, 8.5]
  const towerBackZ = p.frontFaceZ[0] - p.paddleSize.z;
  const baseTower = createBoxFromBounds(
    p.x,
    [p.y[0], d.pusherBaseTopY],
    [p.z[0], towerBackZ],
    materials.plaOrange,
    'pusherStand',
  );
  const topBracket = createBoxFromBounds(
    p.x,
    [d.pusherBaseTopY, p.y[1]],
    [p.z[0], p.shaftZ + d.wallThickness],
    materials.plaOrange,
    'pusherTopBracket',
  );
  pusherGroup.add(baseTower, topBracket);

  // Mikro servo gövdesi (gerçek SG90/MG90S gibi çıkış mili ön kenara yakındır: mil z = -17.3)
  const sv = d.pusherServoSize;
  const servoTopY = p.y[1] - d.wallThickness;
  const servoMesh = createBoxFromBounds(
    [centerX - sv.x * 0.5, centerX + sv.x * 0.5],
    [servoTopY - sv.y, servoTopY],
    [p.shaftZ - sv.z * 0.75, p.shaftZ + sv.z * 0.25],
    materials.servoBlue,
    'pusherServo',
  );
  pusherGroup.add(servoMesh);

  // Kayar kızak ve itici kürek (2.6 x 2.0 x 0.8 cm, ön yüz dinlenmede z = -16.2)
  const guideRail = createBoxFromBounds(
    [centerX - d.pusherLinkWidth * 0.5, centerX + d.pusherLinkWidth * 0.5],
    [d.pusherGuideY, conv.beltTopY],
    [p.z[0], p.frontFaceZ[0]],
    materials.metalSteel,
    'pusherGuideRail',
  );
  pusherGroup.add(guideRail);

  const paddleGroup = new THREE.Group();
  paddleGroup.name = 'pusherPaddleGroup';

  const paddleHalfX = p.paddleSize.x * 0.5;
  const paddle = createBoxFromBounds(
    [centerX - paddleHalfX, centerX + paddleHalfX],
    [conv.beltTopY, conv.beltTopY + p.paddleSize.y],
    [-p.paddleSize.z, 0],
    materials.plaOrange,
    'pusherPaddle',
  );
  paddleGroup.add(paddle);

  // Krank-biyel çubuğu (mil ekseni z = -17.3 ile kürek arkası arasında)
  const linkSpanZ = Math.abs(p.frontFaceZ[0] - p.paddleSize.z - p.shaftZ) + d.wallThickness;
  const linkRod = createBoxFromBounds(
    [centerX - d.pusherLinkWidth * 0.5, centerX + d.pusherLinkWidth * 0.5],
    [conv.beltTopY + p.paddleSize.y - d.pusherLinkThickness, conv.beltTopY + p.paddleSize.y],
    [-p.paddleSize.z - linkSpanZ, -p.paddleSize.z],
    materials.plaLight,
    'pusherConnectingRod',
  );
  paddleGroup.add(linkRod);
  paddleGroup.position.z = p.frontFaceZ[0];
  pusherGroup.add(paddleGroup);

  function setPusherStroke(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    paddleGroup.position.z =
      p.frontFaceZ[0] + (p.frontFaceZ[1] - p.frontFaceZ[0]) * clamped;
  }

  // 4. V ağızlı alma cebi (x[-7.2, -2.8], z[-12, -6.7], y[2, 3.5])
  const pocket = LAYOUT_2A4.pickupPocket;
  const pocketGroup = new THREE.Group();
  pocketGroup.name = 'pickupPocket';

  // Alt platform tablası: y[2, 3] (üst yüz y = 3, bantla aynı hizada, konveyör yan rayına geçmeli)
  const platform = createBoxFromBounds(
    pocket.x,
    [pocket.y[0], pocket.platformTopY],
    pocket.z,
    materials.plaBlue,
    'pocketPlatform',
  );
  pocketGroup.add(platform);

  // Arka alçak dayama duvarı: z[-7, -6.7], y[3, 3.5]
  const backstop = createBoxFromBounds(
    pocket.x,
    [pocket.platformTopY, pocket.y[1]],
    pocket.backstopZ,
    materials.plaBlue,
    'pocketBackstop',
  );
  pocketGroup.add(backstop);

  // V ağızlı yan huni kılavuzları: z[-11.7, -10.6], y[3, 3.5]
  const funnelLenZ = pocket.funnelZ[1] - pocket.funnelZ[0];
  const funnelH = pocket.y[1] - pocket.platformTopY;
  const funnelCenterZ = (pocket.funnelZ[0] + pocket.funnelZ[1]) * 0.5;
  const funnelGeo = new THREE.BoxGeometry(d.pocketFunnelWallThickness, funnelH, funnelLenZ * 1.25);

  const leftFunnel = new THREE.Mesh(funnelGeo, materials.plaBlue);
  leftFunnel.position.set(
    pocket.x[0] + (pocket.productCenter.x - pocket.x[0]) * 0.3,
    pocket.platformTopY + funnelH * 0.5,
    funnelCenterZ,
  );
  leftFunnel.rotation.y = -0.35;

  const rightFunnel = new THREE.Mesh(funnelGeo, materials.plaBlue);
  rightFunnel.position.set(
    pocket.x[1] - (pocket.x[1] - pocket.productCenter.x) * 0.3,
    pocket.platformTopY + funnelH * 0.5,
    funnelCenterZ,
  );
  rightFunnel.rotation.y = 0.35;

  pocketGroup.add(leftFunnel, rightFunnel);

  // 5. Cep IR20 sensörü (-2.2, 3, -8.8) — cebin +x yanında, yana (-x yönüne) bakar
  const pir = LAYOUT_2A4.pocketIr;
  const pocketIrGroup = new THREE.Group();
  pocketIrGroup.name = 'pocketIr';

  const pirPcb = createBoxFromBounds(
    [pir.x, pir.x + mod.y],
    [pir.y - mod.x * 0.5, pir.y + mod.x * 0.5],
    [pir.z - mod.z * 0.5, pir.z + mod.z * 0.5],
    materials.pcbBlue,
    'pocketIrPcb',
  );
  const pirMount = createBoxFromBounds(
    [pocket.x[1], pir.x + mod.y],
    [pocket.y[0], pocket.y[0] + d.wallThickness],
    [pir.z - mod.z * 0.4, pir.z + mod.z * 0.4],
    materials.plaDark,
    'pocketIrBracket',
  );
  const pocketIrLed = new THREE.Mesh(
    new THREE.SphereGeometry(d.irStatusLedRadius, d.rollerSegments, d.rollerSegments),
    materials.pocketIrStatusLed,
  );
  pocketIrLed.position.set(pir.x + mod.y * 0.5, pir.y + mod.x * 0.5 + d.irStatusLedRadius * 0.4, pir.z);
  pocketIrGroup.add(pirPcb, pirMount, pocketIrLed);

  function setPocketIrActive(active) {
    const c = MAKET_STYLE.colors;
    materials.pocketIrStatusLed.color.setHex(active ? c.irLedOn : c.irLedOff);
    materials.pocketIrStatusLed.emissive.setHex(active ? c.irLedOn : 0x000000);
    materials.pocketIrStatusLed.emissiveIntensity = active ? 0.85 : 0;
  }

  // 6. Webcam direği ve kamerası (x[-11, -9], z[-19, -18], y[0, 17.5])
  const cam = LAYOUT_2A4.webcam;
  const webcamGroup = new THREE.Group();
  webcamGroup.name = 'webcam';

  const camBase = createBoxFromBounds(
    cam.x,
    [cam.y[0], d.webcamBaseHeight],
    cam.z,
    materials.plaDark,
    'webcamBase',
  );
  webcamGroup.add(camBase);

  const poleCenterX = (cam.x[0] + cam.x[1]) * 0.5;
  const poleCenterZ = (cam.z[0] + cam.z[1]) * 0.5;
  const poleHeight = cam.y[1] - d.webcamBaseHeight;
  const poleGeo = new THREE.CylinderGeometry(
    d.webcamPoleRadius,
    d.webcamPoleRadius,
    poleHeight,
    d.cylinderSegments,
  );
  const poleMesh = new THREE.Mesh(poleGeo, materials.plaDark);
  poleMesh.position.set(poleCenterX, d.webcamBaseHeight + poleHeight * 0.5, poleCenterZ);
  poleMesh.castShadow = true;
  webcamGroup.add(poleMesh);

  // Kamera kafası: (-10, 16.5, -18.8) noktasından istasyona (-5, 3, -14) bakar
  const headPivot = new THREE.Group();
  headPivot.position.set(cam.headCenter.x, cam.headCenter.y, cam.headCenter.z);
  headPivot.lookAt(st.x, conv.beltTopY, st.z);

  const hs = d.webcamHeadSize;
  const headBox = new THREE.Mesh(
    new THREE.BoxGeometry(hs.x, hs.y, hs.z),
    materials.servoBlack,
  );
  const lensGeo = new THREE.CylinderGeometry(
    d.webcamLensRadius,
    d.webcamLensRadius,
    d.webcamLensLength,
    d.rollerSegments,
  );
  lensGeo.rotateX(Math.PI * 0.5);
  const lensMesh = new THREE.Mesh(lensGeo, materials.metalSteel);
  lensMesh.position.z = hs.z * 0.5 + d.webcamLensLength * 0.5;

  headPivot.add(headBox, lensMesh);
  webcamGroup.add(headPivot);

  return {
    stationMarker: stationGroup,
    stationIr: stationIrGroup,
    setStationIrActive,
    pusher: pusherGroup,
    setPusherStroke,
    pickupPocket: pocketGroup,
    pocketIr: pocketIrGroup,
    setPocketIrActive,
    webcam: webcamGroup,
  };
}
