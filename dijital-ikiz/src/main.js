import { createEventBus } from './core/eventBus.js';
import { createWorld } from './scene/world.js';
import { createCameraBar } from './ui/cameraBar.js';

const appContainer = document.getElementById('app');
const eventBus = createEventBus();
const world = createWorld(appContainer);

createCameraBar(appContainer, (presetKey) => {
  world.setCameraPreset(presetKey);
});

function animate() {
  requestAnimationFrame(animate);
  world.render();
}

animate();

// Geliştirme sırasında konsoldan inceleme kolaylığı
window.__DIJITAL_IKIZ__ = {
  eventBus,
  world,
};
