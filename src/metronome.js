// Keeps the beat. Clicks are booked on the audio clock a little ahead of time,
// so they stay exact however busy the rest of the app is.

import { makeClicks } from './clicks.js';

export const MIN_BPM = 30;
export const MAX_BPM = 250;

// Ways to count, as beats per bar. strong lists the beats accented to begin
// with, counting from 0. A beat is always the note the lower number stands for.
export const METERS = [
  { id: '2/4', beats: 2, strong: [0] },
  { id: '3/4', beats: 3, strong: [0] },
  { id: '4/4', beats: 4, strong: [0] },
  { id: '5/4', beats: 5, strong: [0] },
  { id: '6/8', beats: 6, strong: [0, 3] },
  { id: '7/8', beats: 7, strong: [0] },
  { id: '9/8', beats: 9, strong: [0, 3, 6] },
  { id: '12/8', beats: 12, strong: [0, 3, 6, 9] },
];
export const findMeter = (id) => METERS.find((m) => m.id === id) ?? METERS.find((m) => m.id === '4/4');

/** The meter for a signature, which may be one that is not listed. */
export function meterFor(id) {
  const [beats, unit] = id.split('/').map(Number);
  const every = unit === 8 && beats % 3 === 0 ? 3 : beats;
  return METERS.find((m) => m.id === id) ?? { id, beats, strong: Array.from({ length: beats / every }, (_, i) => i * every) };
}

export const PARTS = [[1, 'None'], [2, 'Two per beat'], [3, 'Triplets'], [4, 'Four per beat']];
export const ACCENTS = ['accent', 'normal', 'silent']; // What a beat can be
export const defaultAccents = ({ beats, strong }) =>
  Array.from({ length: beats }, (_, i) => (strong.includes(i) ? 'accent' : 'normal'));

const CHECK_MS = 25; // Time between looks at what to book next
const AHEAD = 0.15; // Seconds booked in advance
const LEAD_IN = 0.1; // Seconds from pressing start to the first beat

/** Plays clicks, each at its time on the audio clock. */
export class Clicker {
  #context;
  #gain;
  #clicks = new Map(); // By sound, each a promise until it is ready
  #sound = null; // The clicks in use
  #wanted = null; // The name of the sound asked for last
  #pending = new Set(); // Clicks that have not finished, to cancel on stop
  #ringing = new Map(); // The last click of each kind, to end when the next begins

  /** output is the AudioNode to play through. */
  constructor(context, output) {
    this.#context = context;
    this.#gain = new GainNode(context);
    this.#gain.connect(output);
  }

  /** Changes to another sound, one of those in clicks.js. */
  async setSound(name) {
    if (!this.#clicks.has(name)) this.#clicks.set(name, makeClicks(this.#context, name));
    this.#wanted = name;
    const clicks = await this.#clicks.get(name);
    if (this.#wanted === name) this.#sound = clicks;
  }

  /** From 0 to 1, in steps that sound even. */
  set volume(volume) {
    this.#gain.gain.setTargetAtTime(volume ** 2, this.#context.currentTime, 0.005);
  }

  /** kind is 'accent', 'normal' or 'part'. count picks one of several recordings, in turn. */
  click(kind, time, count) {
    if (!this.#sound) return; // Still being made
    const variants = this.#sound[kind];
    const { buffer, lead, speed, level } = variants[count % variants.length];
    const at = Math.max(time - lead, this.#context.currentTime);
    // A gong still sounding when it is struck again starts afresh
    this.#ringing.get(kind)?.gain.setTargetAtTime(0, at, 0.01);

    const source = new AudioBufferSourceNode(this.#context, { buffer, playbackRate: speed });
    const gain = new GainNode(this.#context, { gain: level });
    source.connect(gain).connect(this.#gain);
    source.start(at);
    this.#ringing.set(kind, gain);
    this.#pending.add(source);
    source.addEventListener('ended', () => {
      this.#pending.delete(source);
      gain.disconnect();
    });
  }

  stop() {
    for (const click of this.#pending) click.stop();
    this.#pending.clear();
    this.#ringing.clear();
  }
}

export class Metronome {
  #context;
  #clicker;
  #timer = null;
  #next = 0; // When the next click is due
  #beat = 0; // Its place in the bar
  #part = 0; // Its place in the beat
  #count = 0; // Beats since the start
  #booked = []; // Beats booked and not yet over: { time, beat, count }

  // May be changed at any time, also while running
  bpm = 100;
  accents = ['accent', 'normal', 'normal', 'normal']; // One per beat of the bar
  parts = 1; // Clicks per beat

  /** output is the AudioNode to play through. */
  constructor(context, output) {
    this.#context = context;
    this.#clicker = new Clicker(context, output);
  }

  /** Changes to another sound, one of those in clicks.js. */
  setSound(name) {
    return this.#clicker.setSound(name);
  }

  get running() {
    return this.#timer !== null;
  }

  /** From 0 to 1, in steps that sound even. */
  set volume(volume) {
    this.#clicker.volume = volume;
  }

  start() {
    this.stop();
    this.#next = this.#context.currentTime + LEAD_IN;
    this.#beat = this.#part = this.#count = 0;
    this.#timer = setInterval(() => this.#book(), CHECK_MS);
    this.#book();
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = null;
    this.#booked = [];
    this.#clicker.stop();
  }

  /**
   * What can be heard at this moment: beat is the place in the bar, count the
   * beats since the start, and progress how far it is to the next, from 0 to 1.
   * Null when stopped or not yet at the first beat.
   */
  now() {
    const time = this.#context.currentTime - (this.#context.outputLatency || 0);
    while (this.#booked.length > 1 && this.#booked[1].time <= time) this.#booked.shift();
    const [current, following] = this.#booked;
    if (!current || current.time > time) return null;
    const end = following?.time ?? current.time + 60 / this.bpm;
    const progress = Math.min(1, (time - current.time) / (end - current.time));
    return { beat: current.beat, count: current.count, progress };
  }

  #book() {
    // After the computer sleeps, carry on from now rather than catching up
    if (this.#next < this.#context.currentTime - 0.5) this.#next = this.#context.currentTime;
    while (this.#next < this.#context.currentTime + AHEAD) {
      if (this.#beat >= this.accents.length) this.#beat = 0; // The meter was changed
      if (this.#part === 0) this.#booked.push({ time: this.#next, beat: this.#beat, count: this.#count++ });

      const accent = this.accents[this.#beat];
      if (accent !== 'silent') this.#clicker.click(this.#part > 0 ? 'part' : accent, this.#next, this.#count - 1);

      this.#next += 60 / this.bpm / this.parts;
      if (++this.#part >= this.parts) {
        this.#part = 0;
        this.#beat++;
      }
    }
  }
}
