/**
 * Procedural Web Audio Engine for Bakery 3D Digital Twin.
 * Zero external audio assets — synthesizes soft filtered industrial hum and crisp Andon/UI tones.
 * Safe in headless/SSR environments and always silent when disabled (default).
 */

let audioCtx: AudioContext | null = null;
let audioEnabled = false;

let humSource: AudioBufferSourceNode | null = null;
let humGain: GainNode | null = null;
let humFilter: BiquadFilterNode | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function ensureContext(): AudioContext | null {
  if (audioCtx) return audioCtx;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

function startIndustrialHum(ctx: AudioContext): void {
  if (humSource) return;
  try {
    // Generate 3-second seamless brown/pink-filtered noise buffer
    const sampleRate = ctx.sampleRate || 44100;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft brown-noise integrator for warm low-frequency factory rumble
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.2;
    }

    // Gentle crossfade at loop seam to prevent clicks
    const fadeSamples = Math.min(2048, Math.floor(length * 0.05));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[i] *= t;
      data[length - 1 - i] *= t;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 135;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.45); // subtle hum <= 0.025

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);

    humSource = source;
    humFilter = filter;
    humGain = gain;
  } catch {
    // Ignore autoplay/audio device failures
  }
}

function stopIndustrialHum(): void {
  if (!humSource) return;
  const src = humSource;
  const gain = humGain;
  const filter = humFilter;
  humSource = null;
  humGain = null;
  humFilter = null;

  try {
    if (audioCtx && gain) {
      const now = audioCtx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
    }
    setTimeout(() => {
      try {
        src.stop();
        src.disconnect();
        filter?.disconnect();
        gain?.disconnect();
      } catch {
        // Ignore already-stopped errors
      }
    }, 150);
  } catch {
    // Ignore cleanup errors
  }
}

export function setAudioEnabled(enabled: boolean): void {
  audioEnabled = enabled;
  if (!enabled) {
    stopIndustrialHum();
    return;
  }

  const ctx = ensureContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (audioEnabled) {
          startIndustrialHum(ctx);
        }
      }).catch(() => {
        // Browser may block resume until user gesture
      });
    } else {
      startIndustrialHum(ctx);
    }
  } catch {
    // Ignore audio context errors
  }
}

export function playUiClick(): void {
  if (!audioEnabled) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state !== 'running') return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.032);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore audio errors
  }
}

export function playAndonAlarm(): void {
  if (!audioEnabled) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state !== 'running') return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.14 },
      { freq: 659.25, start: 0.16, dur: 0.18 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.075, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.01);
    }
  } catch {
    // Ignore audio errors
  }
}

export function playSuccessChime(): void {
  if (!audioEnabled) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state !== 'running') return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: 0, dur: 0.12 },
      { freq: 783.99, start: 0.11, dur: 0.22 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.055, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.01);
    }
  } catch {
    // Ignore audio errors
  }
}
