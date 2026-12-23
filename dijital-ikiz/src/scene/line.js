import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE, toSceneZ } from '../config.js';
import { makePivot } from './maketModel.js';

/** Üretim hattı: dönen makaralar, akan bant, sarkaç itici, iki IR20'nin ışını ve LED'i. */
export function createLine(model, materials) {
  const { groups: g, joints: j } = model;
  const c = LAYOUT_2A4.conveyor;
  const d = MAKET_STYLE.dims;
  const lineZ = toSceneZ(c.productLineZ);

  const conveyor = new THREE.Group();
  conveyor.name = 'conveyor';
  const rollers = [
    makePivot('rollerIdle', [g.roller_idle], j.gergi_mili.point),
    makePivot('rollerDrive', [g.roller_drive], j.motor_mili.point),
  ];
  conveyor.add(g.conveyor, ...rollers);

  // Bandın aktığını gösteren enine çizgiler
  const span = c.rollerX[1] - c.rollerX[0];
  const slatCount = Math.floor(span / d.beltSlatSpacingCm);
  const spacing = span / slatCount;
  const slatGeo = new THREE.BoxGeometry(d.beltSlatWidthCm, d.beltSlatHeightCm, c.beltWidth - d.beltSlatWidthCm);
  const slats = Array.from({ length: slatCount }, () => {
    const slat = new THREE.Mesh(slatGeo, materials.beltSlat);
    slat.position.set(0, c.beltTopY, lineZ);
    conveyor.add(slat);
    return slat;
  });
  const wrapRadius = c.rollerDiameter * 0.5 + c.beltThickness;

  function setBeltDistance(distanceCm) {
    // Bant üstte +X yönüne akar
    for (const r of rollers) r.rotation.z = -distanceCm / wrapRadius;
    slats.forEach((slat, i) => {
      slat.position.x = c.rollerX[0] + ((((i * spacing + distanceCm) % span) + span) % span);
    });
  }

  // Sarkaç itici: kürek ön yüzü çekirdekteki doğrusal ilerlemeyle aynı yerde olsun diye sinüs üzerinden
  const lever = makePivot('pusherLever', [g.pusher_lever], j.itici.point);
  const pusher = new THREE.Group();
  pusher.name = 'pusher';
  pusher.add(g.pusher_post, lever);
  const swing = LAYOUT_2A4.pusher.swingDeg * THREE.MathUtils.DEG2RAD;

  function setPusherStroke(progress) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const angle = Math.asin(Math.sin(swing) * (2 * p - 1));
    lever.quaternion.setFromAxisAngle(j.itici.axis, angle - j.itici.value * THREE.MathUtils.DEG2RAD);
  }

  // IR20 LED'leri ve ışınları
  const ledGeo = new THREE.SphereGeometry(d.irStatusLedRadius, d.rollerSegments, d.rollerSegments);
  const makeIr = (name, group, ledMaterial, ledPos, beamFrom, beamTo) => {
    const holder = new THREE.Group();
    holder.name = name;
    const led = new THREE.Mesh(ledGeo, ledMaterial);
    led.position.copy(ledPos);
    const beamMaterial = materials.irBeam.clone();
    const length = beamFrom.distanceTo(beamTo);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(d.irBeamRadius, d.irBeamRadius, length, d.rollerSegments),
      beamMaterial,
    );
    beam.position.lerpVectors(beamFrom, beamTo, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamTo.clone().sub(beamFrom).normalize());
    holder.add(group, led, beam);

    const setActive = (active) => {
      const colors = MAKET_STYLE.colors;
      ledMaterial.color.setHex(active ? colors.irLedOn : colors.irLedOff);
      ledMaterial.emissive.setHex(active ? colors.irLedOn : 0x000000);
      ledMaterial.emissiveIntensity = active ? 0.85 : 0;
      beamMaterial.opacity = active ? d.irBeamActiveOpacity : d.irBeamIdleOpacity;
    };
    return { holder, setActive };
  };

  const ir = LAYOUT_2A4.stationIr;
  const stationIr = makeIr(
    'stationIr',
    g.station_ir,
    materials.irStatusLed,
    new THREE.Vector3(ir.x, ir.y + d.irLedRiseCm, toSceneZ(ir.z[0]) - d.irLedInsetCm),
    new THREE.Vector3(ir.x, ir.y, toSceneZ(ir.z[1])),
    new THREE.Vector3(ir.x, ir.y, toSceneZ(c.z[1])),
  );
  const pir = LAYOUT_2A4.pocketIr;
  const pocket = LAYOUT_2A4.pickupPocket;
  const pocketIr = makeIr(
    'pocketIr',
    g.pocket_ir,
    materials.pocketIrStatusLed,
    new THREE.Vector3(pir.boardEndX - d.irLedInsetCm, pir.y + d.irLedRiseCm, toSceneZ(pir.z)),
    new THREE.Vector3(pir.x, pir.y, toSceneZ(pir.z)),
    new THREE.Vector3(pocket.x[0], pir.y, toSceneZ(pir.z)),
  );

  setBeltDistance(0);
  setPusherStroke(0);
  stationIr.setActive(false);
  pocketIr.setActive(false);

  return {
    conveyor,
    rollers,
    setBeltDistance,
    pusher,
    pusherLever: lever,
    setPusherStroke,
    stationIr: stationIr.holder,
    setStationIrActive: stationIr.setActive,
    pocketIr: pocketIr.holder,
    setPocketIrActive: pocketIr.setActive,
  };
}
