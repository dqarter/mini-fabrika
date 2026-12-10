import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE, ROOM_CONFIG } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * Kontrol ve Server Odası (x[23, 34.5], z[-19, 19], y[0, 6.4]).
 * İçeride: 2x ESP32, L298N, INA219, ADXL345, DHT22.
 * Batı duvarında kapı: z[8, 12] + reed sensör.
 * Üst şeffaf kapakta: 12V fan, OLED ekran, buzzer, alarm LED.
 */
export function createControlRoom(materials) {
  const r = LAYOUT_2A4.controlRoom;
  const d = MAKET_STYLE.dims;
  const wt = d.roomWallThickness;
  const lidT = d.roomLidThickness;
  const wallTopY = r.y[1] - lidT;

  const group = new THREE.Group();
  group.name = 'controlRoom';

  // Oda tabanı
  const floor = createBoxFromBounds(
    r.x,
    [r.y[0], d.floorThickness],
    r.z,
    materials.plaDark,
    'roomFloor',
  );
  group.add(floor);

  // Kuzey (-z), Güney (+z) ve Doğu (+x) duvarları
  group.add(
    createBoxFromBounds(r.x, [d.floorThickness, wallTopY], [r.z[0], r.z[0] + wt], materials.roomWall, 'roomNorthWall'),
    createBoxFromBounds(r.x, [d.floorThickness, wallTopY], [r.z[1] - wt, r.z[1]], materials.roomWall, 'roomSouthWall'),
    createBoxFromBounds([r.x[1] - wt, r.x[1]], [d.floorThickness, wallTopY], [r.z[0] + wt, r.z[1] - wt], materials.roomWall, 'roomEastWall'),
  );

  // Batı (-x) duvarı: kapı boşluğu z[8, 12] etrafında bölünmüş + üst lento
  const westWallNorth = createBoxFromBounds(
    [r.x[0], r.x[0] + wt],
    [d.floorThickness, wallTopY],
    [r.z[0] + wt, r.westDoorZ[0]],
    materials.roomWall,
    'roomWestWallNorth',
  );
  const westWallSouth = createBoxFromBounds(
    [r.x[0], r.x[0] + wt],
    [d.floorThickness, wallTopY],
    [r.westDoorZ[1], r.z[1] - wt],
    materials.roomWall,
    'roomWestWallSouth',
  );
  const doorLintel = createBoxFromBounds(
    [r.x[0], r.x[0] + wt],
    [d.roomDoorHeight, wallTopY],
    r.westDoorZ,
    materials.roomWall,
    'roomDoorLintel',
  );
  group.add(westWallNorth, westWallSouth, doorLintel);

  // Menteşeli kapı kanadı (z = 8 ekseninden açılabilir) ve reed sensör
  const doorPivot = new THREE.Group();
  doorPivot.name = 'roomDoorPivot';
  doorPivot.position.set(r.x[0] + wt * 0.5, d.floorThickness, r.westDoorZ[0]);

  const doorWidth = r.westDoorZ[1] - r.westDoorZ[0];
  const doorH = d.roomDoorHeight - d.floorThickness;
  const doorMesh = createBoxFromBounds(
    [-wt * 0.4, wt * 0.4],
    [0, doorH],
    [0, doorWidth],
    materials.roomDoor,
    'roomDoorPanel',
  );
  doorPivot.add(doorMesh);
  group.add(doorPivot);

  // Kapı reed manyetik sensörü (kasa üstünde küçük blok)
  const reedSwitch = createBoxFromBounds(
    [r.x[0] + wt, r.x[0] + wt * 2],
    [d.roomDoorHeight - wt * 1.5, d.roomDoorHeight],
    [r.westDoorZ[1] - wt * 2, r.westDoorZ[1]],
    materials.servoBlack,
    'doorReedSensor',
  );
  group.add(reedSwitch);

  // Oda içi elektronik kartlar (şeffaf kapaktan görünür)
  const lay = d.roomInternalLayout;
  const by = d.roomBoardY;

  function addBoard(center, size, mat, name) {
    const mesh = createBoxFromBounds(
      [center.x - size.x * 0.5, center.x + size.x * 0.5],
      [by, by + size.y],
      [center.z - size.z * 0.5, center.z + size.z * 0.5],
      mat,
      name,
    );
    group.add(mesh);
    return mesh;
  }

  addBoard(lay.esp32Line, d.esp32Size, materials.servoBlack, 'esp32Card1');
  addBoard(lay.esp32Room, d.esp32Size, materials.servoBlack, 'esp32Card2');
  addBoard(lay.l298n, d.l298nSize, materials.pcbRed, 'l298nDriver');
  addBoard(lay.ina219, d.smallSensorSize, materials.pcbBlue, 'ina219Sensor');
  addBoard(lay.adxl345, d.smallSensorSize, materials.pcbGreen, 'adxl345Sensor');
  addBoard(lay.dht22, d.dht22Size, materials.plaLight, 'dht22Sensor');

  // Üst yarı-şeffaf kapak: y[6.15, 6.4]
  const lid = createBoxFromBounds(
    r.x,
    [wallTopY, r.y[1]],
    r.z,
    materials.roomLid,
    'roomAcrylicLid',
  );
  group.add(lid);

  // Kapak üstü modüller (kapak üst yüzü y = 6.4 içine/üstüne gömülü sade modüller, toplam zarfı koruyacak şekilde)
  const topMountBaseY = wallTopY;

  // 12V soğutma fanı çerçevesi ve döner pervane göbeği
  const fanHousingSize = d.roomFanRadius * 2.1;
  const fanFrame = createBoxFromBounds(
    [lay.fan.x - fanHousingSize * 0.5, lay.fan.x + fanHousingSize * 0.5],
    [topMountBaseY - d.roomFanHeight * 0.5, r.y[1]],
    [lay.fan.z - fanHousingSize * 0.5, lay.fan.z + fanHousingSize * 0.5],
    materials.servoBlack,
    'roomFanFrame',
  );
  group.add(fanFrame);

  const fanRotor = new THREE.Group();
  fanRotor.name = 'roomFanRotor';
  fanRotor.position.set(lay.fan.x, r.y[1] - lidT * 0.3, lay.fan.z);

  const hubGeo = new THREE.CylinderGeometry(
    d.roomFanRadius * 0.35,
    d.roomFanRadius * 0.35,
    lidT,
    d.rollerSegments,
  );
  fanRotor.add(new THREE.Mesh(hubGeo, materials.plaDark));

  const bladeGeo = new THREE.BoxGeometry(d.roomFanRadius * 1.75, lidT * 0.5, d.roomFanRadius * 0.28);
  const blade1 = new THREE.Mesh(bladeGeo, materials.plaLight);
  const blade2 = new THREE.Mesh(bladeGeo, materials.plaLight);
  blade2.rotation.y = Math.PI * 0.5;
  fanRotor.add(blade1, blade2);
  group.add(fanRotor);

  // 0.96" OLED ekran
  const os = d.roomOledSize;
  const oledPcb = createBoxFromBounds(
    [lay.oled.x - os.x * 0.5, lay.oled.x + os.x * 0.5],
    [r.y[1] - os.y, r.y[1]],
    [lay.oled.z - os.z * 0.5, lay.oled.z + os.z * 0.5],
    materials.pcbBlue,
    'roomOledPcb',
  );
  const oledDisplay = createBoxFromBounds(
    [lay.oled.x - os.x * 0.38, lay.oled.x + os.x * 0.38],
    [r.y[1] - os.y * 0.4, r.y[1]],
    [lay.oled.z - os.z * 0.32, lay.oled.z + os.z * 0.32],
    materials.oledGlow,
    'roomOledScreen',
  );
  group.add(oledPcb, oledDisplay);

  // Aktif buzzer
  const buzzerGeo = new THREE.CylinderGeometry(
    d.roomBuzzerRadius,
    d.roomBuzzerRadius,
    d.roomBuzzerHeight,
    d.rollerSegments,
  );
  const buzzerMesh = new THREE.Mesh(buzzerGeo, materials.buzzerBlack);
  buzzerMesh.position.set(lay.buzzer.x, r.y[1] - d.roomBuzzerHeight * 0.5, lay.buzzer.z);
  buzzerMesh.name = 'roomBuzzer';
  group.add(buzzerMesh);

  // Kırmızı alarm LED'i
  const ledGeo = new THREE.SphereGeometry(d.roomLedRadius, d.rollerSegments, d.rollerSegments);
  const alarmLedMesh = new THREE.Mesh(ledGeo, materials.alarmLed);
  alarmLedMesh.position.set(lay.led.x, r.y[1] - d.roomLedRadius * 0.2, lay.led.z);
  alarmLedMesh.name = 'roomAlarmLed';
  group.add(alarmLedMesh);

  function updateRoomVisuals(roomState, dtSec) {
    if (roomState.fanActive) {
      fanRotor.rotation.y += ROOM_CONFIG.fanSpinRadPerSec * dtSec;
    }

    // Kapı batı duvarından dışarı (-X yönüne) doğru açılır
    doorPivot.rotation.y = roomState.doorOpen ? ROOM_CONFIG.doorOpenAngleRad : 0;

    const c = MAKET_STYLE.colors;
    const ledOn = roomState.alarmActive && roomState.alarmBlinkOn;
    materials.alarmLed.color.setHex(ledOn ? c.ledAlarmOn : c.ledOff);
    materials.alarmLed.emissive.setHex(ledOn ? c.ledAlarmOn : 0x000000);
    materials.alarmLed.emissiveIntensity = ledOn ? 1.1 : 0;
  }

  return {
    group,
    doorPivot,
    fanRotor,
    alarmLedMesh,
    updateRoomVisuals,
  };
}
