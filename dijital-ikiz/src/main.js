import { TIMING_CONFIG } from './config.js';
import { createArmLogic } from './core/armLogic.js';
import { createDataStore } from './core/dataStore.js';
import { createEventBus } from './core/eventBus.js';
import { createLineLogic } from './core/lineLogic.js';
import { createRoomLogic } from './core/roomLogic.js';
import { createPcCoordinator } from './mock/index.js';
import { createScenarioRunner } from './mock/scenarios.js';
import { createMockYolo } from './mock/yolo.js';
import { createWorld } from './scene/world.js';
import { createBuzzerAudio } from './ui/buzzerAudio.js';
import { createCameraBar } from './ui/cameraBar.js';
import { createPanel } from './ui/panel.js';

const appContainer = document.getElementById('app');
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
const buzzerAudio = createBuzzerAudio();
const world = createWorld(appContainer);

let simSpeedMultiplier = TIMING_CONFIG.defaultSimSpeed;

createCameraBar(appContainer, (presetKey) => {
  world.setCameraPreset(presetKey);
});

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

function animate(nowMs) {
  requestAnimationFrame(animate);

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

  const lineState = lineLogic.getState();
  const armState = armLogic.getState();
  const roomState = roomLogic.getState();
  const storeState = dataStore.getState();

  parts.setBeltDistance(lineState.beltDistanceCm);
  parts.setStationIrActive(lineState.stationIrActive);
  parts.setPocketIrActive(lineState.pocketIrActive);
  parts.setPusherStroke(lineState.pusherProgress);
  parts.setArmPose(armState.angles);
  parts.updateRoomVisuals(roomState, scaledDt);
  parts.syncProducts([...lineState.products, ...armState.products]);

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
