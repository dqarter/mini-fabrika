import { BACKGROUND_CONFIG } from '../config.js';

/**
 * Tarayıcı sahneyi çizmeyi bıraktığında (sekme arkada) `onTick(nowMs)` çağırır.
 * `document.hidden` her durumda güvenilir olmadığı için son çizilen kareye bakılır.
 * Sayfa zamanlayıcıları arka planda yavaşlatıldığından süre bir Web Worker'da tutulur.
 */
export function startBackgroundTicker(onTick) {
  let lastFrameMs = performance.now();

  const source = `setInterval(() => postMessage(0), ${BACKGROUND_CONFIG.tickMs});`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = () => {
    const nowMs = performance.now();
    if (nowMs - lastFrameMs > BACKGROUND_CONFIG.frameTimeoutMs) onTick(nowMs);
  };

  return {
    /** Her çizilen karede çağrılır. */
    markFrame(nowMs) {
      lastFrameMs = nowMs;
    },
  };
}
