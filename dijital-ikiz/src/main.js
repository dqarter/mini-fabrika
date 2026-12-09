import { createEventBus } from './core/eventBus.js';
import { createWorld } from './scene/world.js';

const appContainer = document.getElementById('app');
const eventBus = createEventBus();
const world = createWorld(appContainer);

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
