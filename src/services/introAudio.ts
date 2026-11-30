// Custom Web Audio API Sonic Logo Synthesizer for FreeTube App Opening
// Combines:
//  1. Netflix "Tudum"-inspired tactile double-transient sub-bass impact (organic wood/ring knock + warm cinema drop)
//  2. YouTube (Antfood)-inspired warm human harmonic resolution (marimba-like mallet flourish + velvety Dmaj9 bloom)
//  3. Sculpted stereo air-ribbon sweep synced to the spectral light burst

export interface IntroAudioHandle {
  played: boolean;
  blocked: boolean;
  stop: () => void;
}

let sharedAudioCtx: AudioContext | null = null;
let activeMasterGain: GainNode | null = null;
let activeStopTimer: ReturnType<typeof setTimeout> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function createWarmSaturationCurve(amount = 24): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-tinted noise for warm cinematic air texture
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 0.45;
    }
  }
  return buffer;
}

function triggerWoodyTap(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  pitchHz: number,
  gainPeak: number
): void {
  // Organic tactile knock (inspired by Lon Bender's ring-on-wood transient)
  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitchHz * 1.9, startTime);
  osc.frequency.exponentialRampToValueAtTime(pitchHz, startTime + 0.028);
  osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.62, startTime + 0.09);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(pitchHz * 2.2, startTime);
  filter.Q.setValueAtTime(2.6, startTime);

  bodyGain.gain.setValueAtTime(0.0001, startTime);
  bodyGain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.004);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.095);

  osc.connect(filter);
  filter.connect(bodyGain);
  bodyGain.connect(dest);

  osc.start(startTime);
  osc.stop(startTime + 0.11);
}

function triggerSubPunch(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  startHz: number,
  endHz: number,
  durationSec: number,
  gainPeak: number
): void {
  const osc = ctx.createOscillator();
  const subHarmonic = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  const lowpass = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(startHz, startTime);
  osc.frequency.exponentialRampToValueAtTime(endHz, startTime + durationSec * 0.72);

  // Subtle octave warmth so phone speakers clearly feel the punch
  subHarmonic.type = 'triangle';
  subHarmonic.frequency.setValueAtTime(startHz * 2, startTime);
  subHarmonic.frequency.exponentialRampToValueAtTime(endHz * 2, startTime + durationSec * 0.6);

  const harmonicGain = ctx.createGain();
  harmonicGain.gain.setValueAtTime(0.26, startTime);

  shaper.curve = createWarmSaturationCurve(18);
  shaper.oversample = '2x';

  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(240, startTime);
  lowpass.frequency.exponentialRampToValueAtTime(95, startTime + durationSec);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(gainPeak * 0.52, startTime + durationSec * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(shaper);
  subHarmonic.connect(harmonicGain);
  harmonicGain.connect(shaper);
  shaper.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(dest);

  osc.start(startTime);
  subHarmonic.start(startTime);
  osc.stop(startTime + durationSec + 0.04);
  subHarmonic.stop(startTime + durationSec + 0.04);
}

function triggerOrganicMalletNote(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  freqHz: number,
  pan: number,
  gainPeak: number,
  decaySec: number
): void {
  // Warm marimba/kalimba-like organic pluck (Antfood YouTube human warmth)
  const fundamental = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  const env = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  fundamental.type = 'sine';
  fundamental.frequency.setValueAtTime(freqHz * 0.992, startTime);
  fundamental.frequency.exponentialRampToValueAtTime(freqHz, startTime + 0.025);

  // Marimba 4th-harmonic resonance that fades quickly
  overtone.type = 'triangle';
  overtone.frequency.setValueAtTime(freqHz * 3.98, startTime);

  overtoneGain.gain.setValueAtTime(0.0001, startTime);
  overtoneGain.gain.linearRampToValueAtTime(gainPeak * 0.22, startTime + 0.005);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freqHz * 5.5, startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(500, freqHz * 1.9), startTime + decaySec);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec);

  fundamental.connect(filter);
  overtone.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(env);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, startTime);
    env.connect(panner);
    panner.connect(dest);
  } else {
    env.connect(dest);
  }

  fundamental.start(startTime);
  overtone.start(startTime);
  fundamental.stop(startTime + decaySec + 0.05);
  overtone.stop(startTime + 0.14);
}

function triggerPrismPadBloom(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  durationSec: number
): void {
  // Velvety open Dmaj9 cinema shimmer synced to the spectral ribbons expanding
  const notes = [
    { hz: 146.83, pan: -0.35, detune: -4, gain: 0.13 }, // D3
    { hz: 220.0, pan: 0.35, detune: 3, gain: 0.11 }, // A3
    { hz: 329.63, pan: -0.2, detune: -3, gain: 0.085 }, // E4
    { hz: 369.99, pan: 0.22, detune: 4, gain: 0.085 }, // F#4
    { hz: 587.33, pan: 0.0, detune: 2, gain: 0.05 }, // D5 air
  ];

  const padBus = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(1.1, startTime);
  filter.frequency.setValueAtTime(340, startTime);
  filter.frequency.exponentialRampToValueAtTime(2200, startTime + 0.42);
  filter.frequency.exponentialRampToValueAtTime(580, startTime + durationSec);

  padBus.gain.setValueAtTime(0.0001, startTime);
  padBus.gain.linearRampToValueAtTime(1.0, startTime + 0.26);
  padBus.gain.exponentialRampToValueAtTime(0.32, startTime + durationSec * 0.65);
  padBus.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  filter.connect(padBus);
  padBus.connect(dest);

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.hz, startTime);
    osc.detune.setValueAtTime(n.detune, startTime);
    g.gain.setValueAtTime(n.gain, startTime);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(n.pan, startTime);
      osc.connect(g);
      g.connect(panner);
      panner.connect(filter);
    } else {
      osc.connect(g);
      g.connect(filter);
    }

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.06);
  }
}

function triggerAirRibbonSweep(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  durationSec: number
): void {
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, durationSec + 0.1);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.Q.setValueAtTime(1.4, startTime);
  bandpass.frequency.setValueAtTime(220, startTime);
  bandpass.frequency.exponentialRampToValueAtTime(2600, startTime + 0.34);
  bandpass.frequency.exponentialRampToValueAtTime(620, startTime + durationSec);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.24, startTime + 0.24);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  noise.connect(bandpass);
  bandpass.connect(env);
  env.connect(dest);

  noise.start(startTime);
  noise.stop(startTime + durationSec + 0.05);
}

export function stopIntroSound(): void {
  if (activeStopTimer) {
    clearTimeout(activeStopTimer);
    activeStopTimer = null;
  }
  if (sharedAudioCtx && activeMasterGain) {
    try {
      const now = sharedAudioCtx.currentTime;
      activeMasterGain.gain.cancelScheduledValues(now);
      activeMasterGain.gain.setValueAtTime(Math.max(0.0001, activeMasterGain.gain.value), now);
      activeMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    } catch {}
    activeMasterGain = null;
  }
}

export async function playIntroSound(): Promise<IntroAudioHandle> {
  const ctx = getAudioContext();
  if (!ctx) {
    return { played: false, blocked: false, stop: () => {} };
  }

  stopIntroSound();

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return { played: false, blocked: true, stop: () => {} };
    }
  }

  // Re-check state after resume attempt (some mobile browsers remain suspended without gesture)
  if (ctx.state !== 'running') {
    return { played: false, blocked: true, stop: () => {} };
  }

  const now = ctx.currentTime + 0.015;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-12, now);
  compressor.knee.setValueAtTime(14, now);
  compressor.ratio.setValueAtTime(5, now);
  compressor.attack.setValueAtTime(0.004, now);
  compressor.release.setValueAtTime(0.18, now);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.86, now);
  activeMasterGain = masterGain;

  compressor.connect(masterGain);
  masterGain.connect(ctx.destination);

  // 1) Pre-impact air shimmer as crimson mark ignites
  triggerAirRibbonSweep(ctx, compressor, now, 1.35);

  // 2) Hit 1 ("Ta-") — crisp organic woody knock + tight punch
  triggerWoodyTap(ctx, compressor, now + 0.07, 310, 0.34);
  triggerSubPunch(ctx, compressor, now + 0.07, 86, 46, 0.22, 0.56);

  // 3) Hit 2 ("-DUM") — deeper cinema sub drop right on ribbon expansion frame
  triggerWoodyTap(ctx, compressor, now + 0.26, 225, 0.42);
  triggerSubPunch(ctx, compressor, now + 0.26, 70, 34, 0.78, 0.88);

  // 4) Human organic mallet flourish (YouTube Antfood warmth — D4 -> A4 -> E5 -> F#5)
  triggerOrganicMalletNote(ctx, compressor, now + 0.29, 293.66, -0.28, 0.22, 0.52);
  triggerOrganicMalletNote(ctx, compressor, now + 0.41, 440.0, 0.24, 0.25, 0.58);
  triggerOrganicMalletNote(ctx, compressor, now + 0.54, 659.25, -0.16, 0.21, 0.65);
  triggerOrganicMalletNote(ctx, compressor, now + 0.66, 739.99, 0.14, 0.24, 0.85);

  // 5) Velvety Dmaj9 prismatic ribbon bloom tail
  triggerPrismPadBloom(ctx, compressor, now + 0.34, 1.55);

  activeStopTimer = setTimeout(() => {
    activeMasterGain = null;
    activeStopTimer = null;
  }, 2100);

  return {
    played: true,
    blocked: false,
    stop: stopIntroSound,
  };
}
