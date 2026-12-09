import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * Konveyör bant (x[-25, 15], z[-17, -11], y[0, 3]) ve redüktörlü bant motoru.
 * Ölçüler fabrika_maketi_proje.md 2A.4 ve cad/params.py ile birebirdir.
 */
export function createConveyor(materials) {
  const c = LAYOUT_2A4.conveyor;
  const d = MAKET_STYLE.dims;

  const conveyorGroup = new THREE.Group();
  conveyorGroup.name = 'conveyor';

  // Yan raylar (dış zarf z[-17, -11], üst yüzey y = 3 ile sıfır)
  const northRail = createBoxFromBounds(
    c.x,
    [c.y[0], c.beltTopY],
    [c.z[0], c.z[0] + d.conveyorRailWidth],
    materials.plaDark,
    'northRail',
  );
  const southRail = createBoxFromBounds(
    c.x,
    [c.y[0], c.beltTopY],
    [c.z[1] - d.conveyorRailWidth, c.z[1]],
    materials.plaDark,
    'southRail',
  );
  conveyorGroup.add(northRail, southRail);

  // MDF bant yatağı
  const bedTopY = c.beltTopY - c.beltThickness;
  const bedBottomY = bedTopY - c.bedMdfThickness;
  const mdfBed = createBoxFromBounds(
    [c.rollerX[0], c.rollerX[1]],
    [bedBottomY, bedTopY],
    [c.z[0] + d.conveyorRailWidth, c.z[1] - d.conveyorRailWidth],
    materials.mdfWood,
    'mdfBed',
  );
  conveyorGroup.add(mdfBed);

  // Ara destek dikmeleri (params.py: x = -17, -11, +5 cm)
  const halfPost = d.postWidth * 0.5;
  for (const px of c.bedPostX) {
    const crossBeam = createBoxFromBounds(
      [px - halfPost, px + halfPost],
      [c.y[0], bedBottomY],
      [c.z[0] + d.conveyorRailWidth, c.z[1] - d.conveyorRailWidth],
      materials.plaDark,
      'bedSupport',
    );
    conveyorGroup.add(crossBeam);
  }

  // Gergi ve sürücü makaralar (x = -23.8 ve +13.8, çap 2.2 cm, eksen y = 1.8 cm)
  const rollerRadius = c.rollerDiameter * 0.5;
  const rollerCylinderGeo = new THREE.CylinderGeometry(
    rollerRadius,
    rollerRadius,
    c.rollerLength,
    d.rollerSegments,
  );
  rollerCylinderGeo.rotateX(Math.PI * 0.5);

  // Makara dönüşünün net görünmesi için yan yüzey işaret çubuğu
  const markerGeo = new THREE.BoxGeometry(
    rollerRadius * 1.85,
    d.rollerMarkerWidth,
    c.rollerLength + d.beltSlatHeightCm,
  );

  const shaftGeo = new THREE.CylinderGeometry(
    d.shaftRadius,
    d.shaftRadius,
    c.z[1] - c.z[0],
    d.rollerSegments,
  );
  shaftGeo.rotateX(Math.PI * 0.5);

  const centerZ = (c.z[0] + c.z[1]) * 0.5;
  const rollers = [];

  for (const rx of c.rollerX) {
    const rollerPivot = new THREE.Group();
    rollerPivot.position.set(rx, c.rollerAxisY, centerZ);

    const rollerMesh = new THREE.Mesh(rollerCylinderGeo, materials.plaOrange);
    rollerMesh.castShadow = true;
    const markerMesh = new THREE.Mesh(markerGeo, materials.plaDark);
    rollerPivot.add(rollerMesh, markerMesh);

    conveyorGroup.add(rollerPivot);
    rollers.push(rollerPivot);

    const shaft = new THREE.Mesh(shaftGeo, materials.metalSteel);
    shaft.position.set(rx, c.rollerAxisY, centerZ);
    conveyorGroup.add(shaft);
  }

  // Bant yüzeyi (z[-16, -12], üst yüzey y = 3.0)
  const topBelt = createBoxFromBounds(
    [c.rollerX[0], c.rollerX[1]],
    [c.beltTopY - c.beltThickness, c.beltTopY - d.beltSlatHeightCm * 0.5],
    c.beltZ,
    materials.beltRubber,
    'beltTopSurface',
  );
  const bottomBeltY = c.rollerAxisY - rollerRadius;
  const bottomBelt = createBoxFromBounds(
    [c.rollerX[0], c.rollerX[1]],
    [bottomBeltY - c.beltThickness, bottomBeltY],
    c.beltZ,
    materials.beltRubber,
    'beltReturnSurface',
  );

  const wrapRadius = rollerRadius + c.beltThickness;
  const wrapGeo = new THREE.CylinderGeometry(
    wrapRadius,
    wrapRadius,
    c.beltWidth,
    d.rollerSegments,
  );
  wrapGeo.rotateX(Math.PI * 0.5);

  for (const rx of c.rollerX) {
    const wrap = new THREE.Mesh(wrapGeo, materials.beltRubber);
    wrap.position.set(rx, c.rollerAxisY, centerZ);
    conveyorGroup.add(wrap);
  }

  conveyorGroup.add(topBelt, bottomBelt);

  // Bant hareketini gözle görünür kılan enine bant dikiş/şerit çizgileri (üst yüzey y = 3.0 ile sıfır)
  const spanLength = c.rollerX[1] - c.rollerX[0];
  const slatCount = Math.floor(spanLength / d.beltSlatSpacingCm);
  const actualSpacing = spanLength / slatCount;
  const slatGeo = new THREE.BoxGeometry(
    d.beltSlatWidthCm,
    d.beltSlatHeightCm,
    c.beltWidth - d.beltSlatWidthCm,
  );
  const beltCenterZ = (c.beltZ[0] + c.beltZ[1]) * 0.5;
  const slatY = c.beltTopY - d.beltSlatHeightCm * 0.5;
  const slats = [];

  for (let i = 0; i < slatCount; i += 1) {
    const slat = new THREE.Mesh(slatGeo, materials.beltSlat);
    slat.position.set(c.rollerX[0] + i * actualSpacing, slatY, beltCenterZ);
    slat.receiveShadow = true;
    conveyorGroup.add(slat);
    slats.push({ mesh: slat, baseOffset: i * actualSpacing });
  }

  function setBeltDistance(distanceCm) {
    const angleRad = -distanceCm / wrapRadius;
    for (const rPivot of rollers) {
      rPivot.rotation.z = angleRad;
    }

    for (const s of slats) {
      const wrapped = (((s.baseOffset + distanceCm) % spanLength) + spanLength) % spanLength;
      s.mesh.position.x = c.rollerX[0] + wrapped;
    }
  }

  return {
    group: conveyorGroup,
    rollers,
    setBeltDistance,
  };
}

/**
 * Redüktörlü DC bant motoru (x[12.6, 15], z[-11, -4.6], y[0.5, 3], eksen x = 13.8).
 */
export function createBeltMotor(materials) {
  const m = LAYOUT_2A4.beltMotor;
  const c = LAYOUT_2A4.conveyor;
  const d = MAKET_STYLE.dims;

  const motorGroup = new THREE.Group();
  motorGroup.name = 'beltMotor';

  const splitZ = m.z[0] + (m.z[1] - m.z[0]) * 0.35;

  const bracket = createBoxFromBounds(
    m.x,
    m.y,
    [m.z[0], splitZ],
    materials.plaOrange,
    'motorBracket',
  );
  motorGroup.add(bracket);

  const gearboxEndZ = m.z[0] + (m.z[1] - m.z[0]) * 0.62;
  const gearbox = createBoxFromBounds(
    [m.x[0] + d.wallThickness, m.x[1] - d.wallThickness],
    [m.y[0] + d.wallThickness, m.y[1] - d.wallThickness],
    [splitZ, gearboxEndZ],
    materials.motorBrass,
    'gearbox',
  );
  motorGroup.add(gearbox);

  const bodyLen = m.z[1] - gearboxEndZ;
  const bodyRadius = (m.x[1] - m.x[0]) * 0.42;
  const bodyGeo = new THREE.CylinderGeometry(bodyRadius, bodyRadius, bodyLen, d.rollerSegments);
  bodyGeo.rotateX(Math.PI * 0.5);
  const motorBody = new THREE.Mesh(bodyGeo, materials.metalSteel);
  motorBody.position.set(m.rollerAxisX, c.rollerAxisY, gearboxEndZ + bodyLen * 0.5);
  motorBody.castShadow = true;
  motorGroup.add(motorBody);

  return motorGroup;
}
