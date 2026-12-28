import { midiToFrequency } from './notes.js';
import { resolveDevice } from './devices.js';
import { nearestSamples, renderFork, renderHeld, renderStruck } from './render.js';
import { SAMPLES } from './samples/index.js';

// Low enough for several strings at once; see makeMixer
const TONE_LEVEL = 0.22;
const REED_LEVEL = 0.42;
const STRUCK_LEVEL = 0.46;
const START = 0.02; // Seconds. A held sound must not start or stop with a click
const MUTE = 0.045; // Like a hand laid on a ringing string
const RING_SECONDS = 4.5; // The longest a struck note may last

// How notes in a tab are played. Times are in seconds, and pitches in cents
const PICK = 0.035; // The pluck at the start of a recording, left out of legato notes
const STRUM = 0.014; // From one string to the next
const CHORD_STRUM = 0.011; // From one string to the next, for a whole chord by hand
const CHORD_LEVEL = 0.8;
const vary = (by) => (Math.random() * 2 - 1) * by;
const BEND = 200; // A whole step
const VIBRATO = 28;
const VIBRATO_HZ = 5.5;
const TRILL = 0.07; // Each of its notes
const AHEAD = 0.1; // Seconds before a repeat is due to line it up

// Loudness of each overtone in the steady tone. A plain sine at a low string's
// pitch is almost silent on laptop speakers; overtones make it audible.
const OVERTONES = [0, 1, 0.7, 0.5, 0.35, 0.25, 0.15, 0.1, 0.06];

/**
 * Plays notes, one per string at a time. The sound arguments come from
 * findSound().
 */
export class Player {
  #context = new AudioContext();
  #analyser = new AnalyserNode(this.#context, { fftSize: 2048 });
  #mixer = this.#makeMixer();
  #wave = this.#context.createPeriodicWave(new Float32Array(OVERTONES.length), new Float32Array(OVERTONES));
  #loading = new Map(); // Recordings asked for: file name to a promise
  #recordings = new Map(); // Recordings ready: file name to samples
  #notes = new Map(); // Finished notes, by recording and pitch
  #room = null; // An echo for chords, made when first needed
  #lastTake = new Map(); // The recording last used for each note
  #voices = new Map(); // What is sounding, by string: { source, gain, held }
  #repeat = null; // Timer for the next repeat
  #run = 0; // Goes up on every play and stop, so a slow load can tell it is late

  constructor() {
    this.#analyser.connect(this.#context.destination);
  }

  get context() {
    return this.#context;
  }

  /** Everything the app plays passes through here, for level meters to watch. */
  get output() {
    return this.#analyser;
  }

  /** Resolves to the output device in use. */
  async setOutput(saved) {
    const device = await resolveDevice('audiooutput', saved);
    if (this.#context.sinkId !== device.id) await this.#context.setSinkId(device.id);
    return device;
  }

  /** Loads a sound's recordings ahead of time, so notes start at once. */
  async prepare(sound) {
    await Promise.all((SAMPLES[sound.samples] ?? []).map((s) => this.#record(s.file)));
  }

  /** Plays a note until stopped: held, or struck again and again. */
  async play(string, midi, sound) {
    this.stop();
    const run = this.#run;
    await this.prepare(sound);
    if (run !== this.#run) return;
    let due = this.#context.currentTime;
    const next = () => {
      this.#start(string, midi, sound, Math.max(due, this.#context.currentTime));
      if (sound.held) return;
      due += sound.repeat;
      const wait = due - AHEAD - this.#context.currentTime;
      this.#repeat = setTimeout(next, Math.max(0, wait * 1000));
    };
    next();
  }

  /** Plays a note once, to die away by itself. For sounds that are not held. */
  async playOnce(string, midi, sound) {
    const run = this.#run;
    await this.prepare(sound);
    if (run === this.#run) this.#start(string, midi, sound, this.#context.currentTime);
  }

  /**
   * Books a note of a tab, as described in tab-steps.js, to be played at a time
   * on the context's clock. seconds is how long it lasts. The sound must have
   * been prepared, and not be one that is held.
   */
  strike(note, seconds, sound, at) {
    const start = at + note.delay * STRUM;
    this.#start(note.string, note.midi, sound, start, note, Math.max(0.03, seconds - note.delay * STRUM));
  }

  /**
   * Strums a chord once, as a hand does: notes are { string, midi } from the first
   * string met. No two strings are met equally hard, evenly apart or perfectly in
   * tune, and each comes from its own place, in a small room.
   */
  strum(notes, sound, at, seconds) {
    // All of them are made first, as that may take longer than the hand does
    const made = notes.map(({ midi }) => this.#noteFor(midi, sound));
    let start = Math.max(at, this.#context.currentTime + 0.02);
    notes.forEach((note, i) => {
      const across = notes.length > 1 ? i / (notes.length - 1) : 0;
      this.pluck(note, sound, start, seconds, across, made[i]);
      // The hand speeds up on its way
      start += CHORD_STRUM * (1.15 - 0.4 * across) * (1 + vary(0.2));
    });
  }

  /**
   * Plays one note by hand, across being how far its string is from the first, 0 to 1, and fret, if it is known, how
   * much of that is stopped: the shorter a string, the duller it is for its pitch and the sooner it dies away.
   * made is the note from #noteFor(), if it has been made.
   */
  pluck({ string, midi, fret = 0 }, sound, at, seconds, across, made = null) {
    this.#room ??= this.#makeRoom();
    const how = { level: CHORD_LEVEL * (1 - 0.18 * across) * (1 + vary(0.1)), cents: vary(3), pan: (across - 0.5) * 0.2 + vary(0.03), room: this.#room, made, dull: Math.min(6, fret * 0.3) };
    this.#start(string, midi, sound, at, how, seconds * (1 - Math.min(24, fret) / 50));
  }

  /** Silences everything. */
  stop() {
    this.#run++;
    clearTimeout(this.#repeat);
    for (const voice of this.#voices.values()) {
      this.#end(voice, this.#context.currentTime, voice.held ? START : MUTE);
    }
    this.#voices.clear();
  }

  #start(string, midi, sound, at, how = null, seconds = 0) {
    // A string can only sound one note: playing it ends the last one
    const before = this.#voices.get(string);
    if (before) this.#end(before, at, START / 2);

    let voice;
    if (sound.held && !sound.samples) voice = this.#startTone(midi, at);
    else if (sound.held) voice = this.#startHeld(midi, sound, at);
    else voice = this.#startStruck(midi, sound, at, how, seconds);
    this.#voices.set(string, voice);
    voice.source.addEventListener('ended', () => {
      voice.gain.disconnect();
      if (this.#voices.get(string) === voice) this.#voices.delete(string);
    });
    return voice;
  }

  #end({ source, gain }, at, time) {
    gain.gain.setTargetAtTime(0, at, time);
    source.stop(at + time * 8);
  }

  #startTone(midi, at) {
    const source = new OscillatorNode(this.#context, { frequency: midiToFrequency(midi), periodicWave: this.#wave });
    const gain = new GainNode(this.#context, { gain: 0 });
    gain.gain.setTargetAtTime(TONE_LEVEL, at, START);
    source.connect(gain).connect(this.#mixer);
    source.start(at);
    return { source, gain, held: true };
  }

  #startHeld(midi, sound, at) {
    const { buffer, loop } = this.#noteFor(midi, sound);
    const source = new AudioBufferSourceNode(this.#context, { buffer, loop: true, loopStart: loop[0], loopEnd: loop[1] });
    const gain = new GainNode(this.#context, { gain: REED_LEVEL });
    source.connect(gain).connect(this.#mixer);
    source.start(at);
    return { source, gain, held: true };
  }

  #startStruck(midi, sound, at, how, seconds) {
    // No two notes by hand are equally hard, and harder is also brighter
    const force = Math.random();
    const source = new AudioBufferSourceNode(this.#context, { buffer: (how?.made ?? this.#noteFor(midi, sound)).buffer });
    const colour = new BiquadFilterNode(this.#context, {
      type: 'highshelf',
      frequency: 2500,
      gain: (force - 0.5) * 3 - (how?.dull ?? 0),
    });
    const gain = new GainNode(this.#context, { gain: STRUCK_LEVEL * (0.86 + 0.14 * force) });
    source.connect(colour).connect(gain);
    if (how?.room) {
      source.detune.value = how.cents;
      const place = new StereoPannerNode(this.#context, { pan: how.pan });
      gain.connect(place).connect(this.#mixer);
      place.connect(how.room);
      gain.gain.value *= how.level;
      gain.gain.setTargetAtTime(0, at + seconds, 0.25); // Until the hand rests on the strings
      source.start(at);
      return { source, gain, held: false };
    }
    gain.connect(this.#mixer);
    if (how) this.#shape({ source, colour, gain }, how, seconds, at);
    source.start(at, how?.legato ? PICK : 0);
    return { source, gain, held: false };
  }

  /** Makes a struck note follow its signs in a tab. */
  #shape({ source, colour, gain }, how, seconds, at) {
    const loudness = gain.gain.value * how.level * (how.legato ? 0.8 : 1) * (how.mute ? 1.6 : 1);
    if (how.legato) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(loudness, at + 0.008);
    } else {
      gain.gain.setValueAtTime(loudness, at);
    }
    if (how.mute || how.palm) {
      Object.assign(colour, { type: 'lowpass' });
      colour.frequency.value = how.mute ? 2500 : 1300;
      colour.gain.value = 0;
      gain.gain.setTargetAtTime(0, at + (how.mute ? 0.012 : 0.03), how.mute ? 0.025 : 0.1);
    }

    const { detune } = source;
    const end = at + seconds;
    let cents = 0;
    const moveTo = (value, from, until) => {
      detune.setValueAtTime(cents, from);
      detune.linearRampToValueAtTime(value, until);
      cents = value;
    };
    const quick = Math.min(0.18, seconds * 0.3);
    if (how.bend) moveTo(BEND, at + quick * 0.3, at + quick * 1.3);
    else if (how.release) {
      cents = BEND; // Bent before it was plucked
      detune.setValueAtTime(cents, at);
    }
    if (how.release) moveTo(0, at + seconds * 0.5, at + seconds * 0.5 + quick);
    if (how.trill) {
      for (let i = 1; i * TRILL < Math.min(seconds, RING_SECONDS); i++) {
        detune.setValueAtTime(cents + (i % 2 ? BEND : 0), at + i * TRILL);
      }
    }
    if (how.glide) {
      const slide = Math.min(0.14, seconds * 0.5);
      moveTo(cents + how.glide * 100, end - slide, end);
      if (how.off) gain.gain.setTargetAtTime(0, end - slide, slide / 3);
    }
    if (how.vibrato) {
      const wobble = new OscillatorNode(this.#context, { frequency: VIBRATO_HZ });
      const depth = new GainNode(this.#context, { gain: 0 });
      depth.gain.setTargetAtTime(VIBRATO, at + Math.min(0.12, seconds / 4), 0.06);
      wobble.connect(depth).connect(detune);
      wobble.start(at);
      source.addEventListener('ended', () => wobble.stop());
    }
  }

  /** The note as { buffer, loop }, made from a recording if the sound has any. */
  #noteFor(midi, sound) {
    const take = sound.samples && this.#chooseTake(midi, sound);
    const key = `${take?.file ?? sound.id} ${midi}`;
    if (!this.#notes.has(key)) {
      const rate = this.#context.sampleRate;
      const { samples, loop } = this.#render(take, midi, sound, rate);
      const buffer = this.#context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      this.#notes.set(key, { buffer, loop });
    }
    return this.#notes.get(key);
  }

  #render(take, midi, sound, rate) {
    if (!take) return { samples: renderFork(midiToFrequency(midi), RING_SECONDS, rate) };
    const recording = this.#recordings.get(take.file);
    if (sound.held) return renderHeld(recording, take, midi, rate);
    return { samples: renderStruck(recording, take, midi, RING_SECONDS, rate) };
  }

  /** Never the same recording twice running, if there is a choice. */
  #chooseTake(midi, { samples, borrow = 0 }) {
    const takes = nearestSamples(SAMPLES[samples], midi - borrow);
    const key = `${samples} ${midi}`;
    const last = this.#lastTake.get(key);
    const choices = takes.length > 1 ? takes.filter((t) => t !== last) : takes;
    const take = choices[Math.floor(Math.random() * choices.length)];
    this.#lastTake.set(key, take);
    return take;
  }

  /**
   * Where all strings meet. Sound passes through untouched up to SOFT, and only
   * peaks above it are rounded off. A compressor would do this more smoothly,
   * but it would also dull the attack that makes a pluck sound like one.
   */
  #makeMixer() {
    const SOFT = 0.8;
    const RANGE = 3; // The loudest sum catered for
    const soften = (x) => (x <= SOFT ? x : SOFT + (1 - SOFT) * Math.tanh((x - SOFT) / (1 - SOFT)));
    const curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = (i / 2048 - 1) * RANGE;
      return Math.sign(x) * soften(Math.abs(x));
    });
    const mixer = new GainNode(this.#context, { gain: 1 / RANGE });
    mixer.connect(new WaveShaperNode(this.#context, { curve, oversample: '4x' })).connect(this.#analyser);
    return mixer;
  }

  /** The echo of a small wooden room: a few walls, then many reflections that die away, the high ones first. */
  #makeRoom() {
    const rate = this.#context.sampleRate;
    const echo = this.#context.createBuffer(2, Math.round(rate * 0.55), rate);
    for (let side = 0; side < 2; side++) {
      const samples = echo.getChannelData(side);
      let soft = 0;
      for (let i = Math.round(rate * 0.012); i < samples.length; i++) {
        const time = i / rate;
        soft += (Math.random() * 2 - 1 - soft) * Math.max(0.06, 0.5 - time * 1.4);
        samples[i] = soft * Math.exp(-time * 11);
      }
      for (const [time, level] of [[0.0071, 0.5], [0.0113, 0.4], [0.0179, 0.32], [0.0237, 0.24]]) {
        samples[Math.round(rate * (time + side * 0.0013))] += level;
      }
    }
    const room = new ConvolverNode(this.#context, { buffer: echo });
    room.connect(new GainNode(this.#context, { gain: 0.2 })).connect(this.#mixer);
    return room;
  }

  #record(file) {
    if (!this.#loading.has(file)) {
      const loading = fetch(new URL(`samples/${file}`, import.meta.url))
        .then((response) => response.arrayBuffer())
        .then((data) => this.#context.decodeAudioData(data))
        .then((buffer) => { this.#recordings.set(file, buffer.getChannelData(0)); });
      loading.catch(() => this.#loading.delete(file)); // So the next try starts afresh
      this.#loading.set(file, loading);
    }
    return this.#loading.get(file);
  }
}
