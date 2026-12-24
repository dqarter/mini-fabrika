import { MQTT_TOPICS, TIMING_CONFIG } from './config.js';
import { createArmLogic } from './core/armLogic.js';
import { createDataStore } from './core/dataStore.js';
import { createEventBus } from './core/eventBus.js';
import { createLineLogic } from './core/lineLogic.js';
import { createRoomLogic } from './core/roomLogic.js';
import { createPcCoordinator } from './mock/index.js';
import { createScenarioRunner } from './mock/scenarios.js';
import { createMockYolo } from './mock/yolo.js';
import { startBackgroundTicker } from './net/backgroundTicker.js';
import { connectBroker } from './net/client.js';
import { createMqttBridge } from './net/mqttBridge.js';
import { loadMaketModel } from './scene/maketModel.js';
import { createWorld } from './scene/world.js';
import { createBuzzerAudio } from './ui/buzzerAudio.js';
import { createCameraBar } from './ui/cameraBar.js';
import { createPanel } from './ui/panel.js';

const appContainer = document.getElementById('app');

async function start() {
  const model = await loadMaketModel(`${import.meta.env.BASE_URL}models/maket.glb`);
  const eventBus = createEventBus();
  const lineLogic = createLineLogic({ eventBus });
  const armLogic = createArmLogic({
    eventBus,
    takePocketProduct: () => lineLogic.takePocketProduct(),
  });
  const roomLogic = createRoomLogic({ eventBus });
  const dataStore = createDataStore({ eventBus });
  const pcCoordinator = createPcCoordinator({ eventBus });
  const mockYolo = createMockYolo({ eventBus });
  const scenarioRunner = createScenarioRunner({
    eventBus,
    mockYolo,
    armLogic,
    roomLogic,
  });
  createMqttBridge({ eventBus, client: connectBroker() });
  // Aracıda önceki oturumdan kalan durumların yerine başlangıç durumu geçsin
  eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla' });
  roomLogic.clearAlarm();
  const buzzerAudio = createBuzzerAudio();
  const world = createWorld(appContainer, model);

  let simSpeedMultiplier = TIMING_CONFIG.defaultSimSpeed;

  createCameraBar(appContainer, (presetKey) => {
    world.setCameraPreset(presetKey);
  }, (open) => world.factory.parts.setRoomLidOpen(open));

  const panel = createPanel(appContainer, {
    eventBus,
    mockYolo,
    roomLogic,
    scenarioRunner,
    buzzerAudio,
    onSimSpeedChange: (mult) => {
      simSpeedMultiplier = mult;
    },
  });

  const { parts } = world.factory;
  let lastTimeMs = performance.now();

  function stepSimulation(nowMs) {
    const rawDtSec = Math.min(
      (nowMs - lastTimeMs) * 0.001,
      TIMING_CONFIG.maxFrameDeltaSec,
    );
    lastTimeMs = nowMs;

    const scaledDt = rawDtSec * simSpeedMultiplier;
    scenarioRunner.update(scaledDt);
    mockYolo.update(scaledDt);
    lineLogic.update(scaledDt);
    armLogic.update(scaledDt);
    roomLogic.update(scaledDt);
    return { rawDtSec, scaledDt };
  }

  // Durum sayfası öndeyken ikizin sekmesi arkada kalabilir; simülasyon ve yayın sürmeli
  const backgroundTicker = startBackgroundTicker(stepSimulation);

  function animate(nowMs) {
    requestAnimationFrame(animate);
    backgroundTicker.markFrame(nowMs);
    const { rawDtSec, scaledDt } = stepSimulation(nowMs);

    const lineState = lineLogic.getState();
    const armState = armLogic.getState();
    const roomState = roomLogic.getState();
    const storeState = dataStore.getState();

    parts.setBeltDistance(lineState.beltDistanceCm);
    parts.setStationIrActive(lineState.stationIrActive);
    parts.setPocketIrActive(lineState.pocketIrActive);
    parts.setPusherStroke(lineState.pusherProgress);
    parts.setArmPose(armState.angles);
    parts.updateRoomVisuals(roomState, scaledDt, rawDtSec);
    parts.syncProducts([...lineState.products, ...armState.products], parts.arm.yaw.rotation.y);

    buzzerAudio.setBeeping(roomState.alarmActive && roomState.alarmBlinkOn);
    panel.updateIndicators(lineState, armState, roomState, storeState);

    world.render();
  }

  requestAnimationFrame((t) => {
    lastTimeMs = t;
    animate(t);
  });

  window.__DIJITAL_IKIZ__ = {
    eventBus,
    lineLogic,
    armLogic,
    roomLogic,
    dataStore,
    scenarioRunner,
    pcCoordinator,
    mockYolo,
    world,
  };
}

start().catch((err) => {
  console.error(err);
  const box = document.createElement('p');
  box.className = 'load-error';
  box.textContent = `İkiz açılamadı: ${err.message}`;
  appContainer.appendChild(box);
});
