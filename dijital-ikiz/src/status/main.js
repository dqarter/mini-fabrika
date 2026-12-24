import { STATUS_CONFIG } from '../config.js';
import { createStatusState } from '../core/statusState.js';
import { connectBroker } from '../net/client.js';
import { createStatusView } from './view.js';

const state = createStatusState();
const view = createStatusView(document.body);
const client = connectBroker();

client.on('connect', () => {
  state.setBroker('bagli');
  client.subscribe('fabrika/#');
});
client.on('close', () => state.setBroker('kopuk'));

client.on('message', (topic, raw, packet) => {
  let payload;
  try {
    payload = JSON.parse(raw.toString());
  } catch {
    return; // JSON olmayan mesaj gösterilmez
  }
  state.handleMessage(topic, payload, Date.now(), { retained: packet.retain });
});

setInterval(() => {
  const now = Date.now();
  view.render(state.getStatus(now), now);
}, STATUS_CONFIG.renderIntervalMs);
