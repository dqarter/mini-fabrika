import * as THREE from 'three';
import { MAKET_STYLE, ROOM_CONFIG } from '../config.js';
import { makePivot } from './maketModel.js';

/** 40 mm fan: delikli çerçeve ve dönen pervane. Orijin fanın üst yüzünün ortasıdır. */
function createFan(materials) {
  const f = MAKET_STYLE.dims.fan;
  const fan = new THREE.Group();
  fan.name = 'roomFan';

  const half = f.size * 0.5;
  const outline = new THREE.Shape();
  outline.moveTo(-half, -half).lineTo(half, -half).lineTo(half, half).lineTo(-half, half).closePath();
  outline.holes.push(new THREE.Path().absarc(0, 0, f.holeRadius, 0, Math.PI * 2, true));
  const frameGeo = new THREE.ExtrudeGeometry(outline, { depth: f.height, bevelEnabled: false, curveSegments: 32 });
  frameGeo.rotateX(Math.PI * 0.5);
  fan.add(new THREE.Mesh(frameGeo, materials.fanFrame));

  const rotor = new THREE.Group();
  rotor.name = 'roomFanRotor';
  rotor.position.y = -f.height * 0.5;
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(f.hubRadius, f.hubRadius, f.bladeHeight, 32), materials.fanFrame));
  const bladeLength = f.holeRadius - f.hubRadius - f.bladeGap;
  const bladeGeo = new THREE.BoxGeometry(bladeLength, f.bladeThickness, f.bladeWidth);
  bladeGeo.rotateX(f.bladePitchRad);
  bladeGeo.translate(f.hubRadius + bladeLength * 0.5, 0, 0);
  for (let i = 0; i < f.bladeCount; i += 1) {
    const blade = new THREE.Mesh(bladeGeo, materials.fanBlade);
    blade.rotation.y = (i / f.bladeCount) * Math.PI * 2;
    rotor.add(blade);
  }
  fan.add(rotor);
  fan.traverse((o) => {
    o.castShadow = true;
  });
  return { fan, rotor };
}

/** Kontrol odası: menteşeli kapı, kaldırılabilen kapak (fan, OLED, buzzer, alarm LED'i üstünde) ve ATX kaynağı. */
export function createControlRoom(model, materials) {
  const { groups: g, joints: j } = model;
  const room = new THREE.Group();
  room.name = 'controlRoom';

  const doorPivot = makePivot('roomDoorPivot', [g.room_door], j.kapi.point);

  const lid = new THREE.Group();
  lid.name = 'roomLid';
  const { fan, rotor } = createFan(materials);
  fan.position.set(...MAKET_STYLE.dims.fan.position);
  const alarmLed = g.room_led.children[0];
  alarmLed.material = materials.alarmLed;
  lid.add(g.room_lid, g.room_led, fan);

  room.add(g.room_box, doorPivot, lid);

  let lidTarget = 0;
  function setLidOpen(open) {
    lidTarget = open ? MAKET_STYLE.dims.roomLidLiftCm : 0;
  }

  function updateRoomVisuals(roomState, dtSec, realDtSec = dtSec) {
    if (roomState.fanActive) rotor.rotation.y += ROOM_CONFIG.fanSpinRadPerSec * dtSec;
    doorPivot.quaternion.setFromAxisAngle(j.kapi.axis, roomState.doorOpen ? ROOM_CONFIG.doorOpenAngleRad : 0);

    const step = MAKET_STYLE.dims.roomLidSpeedCmPerSec * realDtSec;
    lid.position.y += THREE.MathUtils.clamp(lidTarget - lid.position.y, -step, step);

    const c = MAKET_STYLE.colors;
    const on = roomState.alarmActive && roomState.alarmBlinkOn;
    materials.alarmLed.color.setHex(on ? c.ledAlarmOn : c.ledOff);
    materials.alarmLed.emissive.setHex(on ? c.ledAlarmOn : 0x000000);
    materials.alarmLed.emissiveIntensity = on ? 1.1 : 0;
  }

  return { group: room, powerSupply: g.power_supply, doorPivot, lid, fanRotor: rotor, alarmLed, setLidOpen, updateRoomVisuals };
}
