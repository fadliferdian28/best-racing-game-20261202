// DUSTLINE GP — sound. One job: WebAudio bleeps and an engine hum, made from
// oscillators only (no audio files). Everything is guarded: no audio context,
// no sound, no crash.
export function makeAudio() {
  return { ctx: null, engine: null, engineGain: null, muted: false, started: false };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineGain.connect(audio.ctx.destination);
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 55;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    audio.engine.connect(filter);
    filter.connect(audio.engineGain);
    audio.engine.start();
    audio.started = true;
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
}

export function setEngine(audio, speedFrac, boosting) {
  if (!audio.ctx || audio.muted) return;
  try {
    audio.engine.frequency.value = 55 + speedFrac * 165 + (boosting ? 40 : 0);
    audio.engineGain.gain.value = 0.045 + speedFrac * 0.05;
  } catch { /* sound is optional */ }
}

export function beep(audio, freq, dur = 0.12, vol = 0.12) {
  if (!audio.ctx || audio.muted) return;
  try {
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
    o.connect(g);
    g.connect(audio.ctx.destination);
    o.start();
    o.stop(audio.ctx.currentTime + dur);
  } catch { /* sound is optional */ }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.engineGain) audio.engineGain.gain.value = 0;
  return audio.muted;
}
