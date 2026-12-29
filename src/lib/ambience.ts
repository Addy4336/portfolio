"use client";

/**
 * The city's ambient sound, synthesised with the Web Audio API: a low,
 * slowly breathing drone, a filtered-noise "city hum", and the occasional
 * soft two-note blip of agents talking. Zero audio files to download.
 * Off by default; only starts from a click.
 */
type Ambience = {
  ctx: AudioContext;
  master: GainNode;
  /** After master, in this order: the low-pass for case studies, the dip under a voice, the meter. */
  muffle: BiquadFilterNode;
  dip: GainNode;
  meter: AnalyserNode;
  noise: AudioBuffer;
  timer: number;
};

let current: Ambience | null = null;
// Remembered while the sound is off, so it starts the way it should be.
let muffled = 0;
let ducked = false;

const DUCKED = 0.25;

/** 0 = open air (18 kHz), 1 = behind a closed door (320 Hz), in even steps to the ear. */
export const muffleHz = (amount: number) => 18000 * (320 / 18000) ** Math.min(1, Math.max(0, amount));

function noiseBuffer(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // brown-ish noise: integrated white noise, softer than hiss
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
}

function blip(ctx: AudioContext, out: AudioNode) {
  const now = ctx.currentTime;
  const base = [660, 740, 880, 990][Math.floor(Math.random() * 4)];
  for (const [i, freq] of [base, base * 1.5].entries()) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = now + i * 0.09;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(0.05, start + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + 0.3);
  }
}

export function startAmbience() {
  if (current) return;
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  const muffle = ctx.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = muffleHz(muffled);
  const dip = ctx.createGain();
  dip.gain.value = ducked ? DUCKED : 1;
  const meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  master.connect(muffle).connect(dip).connect(meter).connect(ctx.destination);
  master.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 1.5);

  // drone: two detuned low sines through a lowpass, with a slow swell
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.18;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 420;
  droneGain.connect(lowpass).connect(master);
  for (const freq of [55, 82.6, 110.3]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(droneGain);
    osc.start();
  }
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.06;
  lfo.connect(lfoGain).connect(droneGain.gain);
  lfo.start();

  // city hum
  const noise = ctx.createBufferSource();
  const buffer = noiseBuffer(ctx);
  noise.buffer = buffer;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 300;
  band.Q.value = 0.6;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.05;
  noise.connect(band).connect(noiseGain).connect(master);
  noise.start();

  const schedule = () => {
    blip(ctx, master);
    if (current) current.timer = window.setTimeout(schedule, 3000 + Math.random() * 5000);
  };
  current = { ctx, master, muffle, dip, meter, noise: buffer, timer: window.setTimeout(schedule, 2000) };
}

export function stopAmbience() {
  const a = current;
  if (!a) return;
  current = null;
  window.clearTimeout(a.timer);
  a.master.gain.cancelScheduledValues(a.ctx.currentTime);
  a.master.gain.setValueAtTime(a.master.gain.value, a.ctx.currentTime);
  a.master.gain.linearRampToValueAtTime(0, a.ctx.currentTime + 0.6);
  window.setTimeout(() => a.ctx.close(), 700);
}

/** A short happy three-note chirp, only if the visitor has turned the sound on. */
export function chirp() {
  const a = current;
  if (!a) return;
  const now = a.ctx.currentTime;
  [784, 988, 1319].forEach((freq, i) => {
    const osc = a.ctx.createOscillator();
    const env = a.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const start = now + i * 0.07;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(0.07, start + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    osc.connect(env).connect(a.master);
    osc.start(start);
    osc.stop(start + 0.25);
  });
}

/** 0..1: how far the city sounds from inside a case study. */
export function setMuffle(amount: number) {
  muffled = amount;
  if (current) current.muffle.frequency.setTargetAtTime(muffleHz(amount), current.ctx.currentTime, 0.25);
}

/** Dips the city under a voice, and brings it back. */
export function duck(on: boolean) {
  ducked = on;
  if (current) current.dip.gain.setTargetAtTime(on ? DUCKED : 1, current.ctx.currentTime, on ? 0.08 : 0.4);
}

/** Loudness right now, 0..1. 0 while the sound is off. */
export function getLevel() {
  if (!current) return 0;
  const samples = new Float32Array(current.meter.fftSize);
  current.meter.getFloatTimeDomainData(samples);
  return Math.min(1, Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length) * 4);
}

/** Air rushing past as the camera takes off, only if the visitor has turned the sound on. */
export function whoosh() {
  const a = current;
  if (!a) return;
  const now = a.ctx.currentTime;
  const air = a.ctx.createBufferSource();
  air.buffer = a.noise;
  const band = a.ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(180, now);
  band.frequency.exponentialRampToValueAtTime(1100, now + 0.7);
  band.frequency.exponentialRampToValueAtTime(160, now + 1.8);
  const env = a.ctx.createGain();
  env.gain.setValueAtTime(0, now);
  env.gain.linearRampToValueAtTime(3, now + 0.6);
  env.gain.linearRampToValueAtTime(0, now + 1.8);
  air.connect(band).connect(env).connect(a.master);
  air.start(now);
  air.stop(now + 1.85);
}
