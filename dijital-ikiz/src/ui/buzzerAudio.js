import { ROOM_CONFIG } from '../config.js';

/**
 * Web Audio API tabanlı sade piezo buzzer ses üreteci (Aşama 5).
 * Ek paket gerektirmez; alarm aktif ve blink fazı açıkken kesikli 880 Hz bip sesi verir.
 */
export function createBuzzerAudio() {
  let audioCtx = null;
  let oscillator = null;
  let gainNode = null;
  let muted = false;
  let currentlyBeeping = false;

  function ensureContext() {
    if (audioCtx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      audioCtx = new AudioCtx();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0;
      gainNode.connect(audioCtx.destination);

      oscillator = audioCtx.createOscillator();
      oscillator.type = 'square';
      oscillator.frequency.value = ROOM_CONFIG.buzzerFreqHz;
      oscillator.connect(gainNode);
      oscillator.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (!ensureContext()) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function setBeeping(shouldBeep) {
    const active = Boolean(shouldBeep) && !muted;
    if (active === currentlyBeeping) return;
    currentlyBeeping = active;

    if (active) {
      unlock();
    }
    if (gainNode && audioCtx) {
      gainNode.gain.setTargetAtTime(
        active ? ROOM_CONFIG.buzzerGain : 0,
        audioCtx.currentTime,
        0.015,
      );
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (muted) {
      setBeeping(false);
    }
  }

  return {
    unlock,
    setBeeping,
    setMuted,
    isMuted: () => muted,
  };
}
