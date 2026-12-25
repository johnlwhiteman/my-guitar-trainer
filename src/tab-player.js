// Plays steps, such as those of a tab, in time. Notes are booked on the audio clock a little ahead, so
// they stay exact however busy the rest of the app is.

const CHECK_MS = 25; // Time between looks at what to book next
const AHEAD = 0.15; // Seconds booked in advance
const ROUNDING = 1e-6; // Thirds of a beat do not add up exactly
const LEAD_IN = 0.1; // Seconds from pressing play to the first step

/** The speed for the next time through. now is 0 for the first. */
export function nextSpeed(now, { from, by, percent, to }) {
  if (now === 0) return from;
  const step = percent ? Math.max(1, Math.round((now * by) / 100)) : by;
  return Math.max(now, Math.min(to, now + step));
}

export class TabPlayer {
  #player;
  #events;
  #timer = null;
  #run = 0; // Goes up on every start and stop, so a slow load can tell it is late
  #options = null;
  #steps = [];
  #index = 0; // The step to book next
  #next = 0; // When it is due
  #bpm = 0;
  #booked = []; // What to report, and when: { time, report }
  #clicker;
  #beats = []; // Of the metronome, booked and not yet over: { time, beat, count, length }
  #count = 0; // Of those since the start
  #clicked = 0; // How far the metronome is, in quarter notes since the start of a bar

  /**
   * events has onStep(column, index, steps), as each step is heard; onPass(bpm),
   * as each time through begins or the speed changes; onBeat(beat), as the metronome
   * is heard; and onEnd(). clicker is what the metronome plays through.
   */
  constructor(player, clicker, events) {
    this.#player = player;
    this.#clicker = clicker;
    this.#events = events;
  }

  get running() {
    return this.#timer !== null;
  }

  /**
   * options() is asked for at the start of every time through, so changes take
   * effect then: { steps, sound, bpm, loop, rise, start, metronome }. metronome is null, or
   * { unit, parts, accents }: the length of its beat in quarter notes, clicks in each, and how
   * its beats are accented. start is how far into a bar the steps begin. rise is how to
   * speed up, { from, by, percent, to } in beats per minute, or null. from is where to carry on
   * from, { index, bpm }, or null for the beginning.
   */
  async start(options, from = null) {
    this.stop();
    const run = this.#run;
    this.#options = options;
    this.#bpm = 0;
    await this.#player.prepare(options().sound);
    if (run !== this.#run) return;
    this.#next = this.#player.context.currentTime + LEAD_IN;
    this.#timer = setInterval(() => this.#tick(), CHECK_MS);
    this.#pass();
    if (from) {
      this.#index = Math.min(from.index, this.#steps.length - 1);
      this.#clicked += this.#steps.slice(0, this.#index).reduce((sum, { beats }) => sum + beats, 0);
      this.setSpeed(from.bpm);
    }
    this.#tick();
  }

  stop() {
    this.#run++;
    clearInterval(this.#timer);
    this.#timer = null;
    this.#booked = [];
    this.#beats = [];
    this.#count = 0;
    this.#player.stop();
    this.#clicker.stop();
  }

  /** Where the metronome is, as Metronome.now() has it. Null while it is not heard. */
  now() {
    const { context } = this.#player;
    const time = context.currentTime - (context.outputLatency || 0);
    while (this.#beats.length > 1 && this.#beats[1].time <= time) this.#beats.shift();
    const [current, following] = this.#beats;
    if (!current || current.time > time) return null;
    const end = following?.time ?? current.time + current.length;
    return { beat: current.beat, count: current.count, progress: Math.min(1, (time - current.time) / (end - current.time)) };
  }

  /** Changes speed at once, also while playing. */
  setSpeed(bpm) {
    this.#bpm = bpm;
    this.#booked = this.#booked.filter(({ report }) => !report.pass);
    if (this.running) this.#events.onPass(bpm);
  }

  #pass() {
    const { steps, bpm, rise, start = 0 } = this.#options();
    this.#bpm = rise ? nextSpeed(this.#bpm, rise) : bpm;
    this.#steps = steps;
    this.#index = 0;
    this.#clicked = start;
    const speed = this.#bpm;
    const report = Object.assign(() => this.#events.onPass(speed), { pass: true });
    this.#booked.push({ time: this.#next, report });
  }

  #tick() {
    const { context } = this.#player;
    // Reports wait for the sound to get through the output device
    const heard = context.currentTime - (context.outputLatency || 0);
    while (this.#booked.length && this.#booked[0].time <= heard) {
      this.#booked.shift().report();
      if (!this.running) return;
    }
    while (this.#next !== null && this.#next < context.currentTime + AHEAD) {
      if (this.#index === this.#steps.length) {
        if (!this.#options().loop) {
          this.#booked.push({ time: this.#next, report: () => this.#finish() });
          this.#next = null;
          return;
        }
        this.#pass();
        if (this.#steps.length === 0) this.#finish(); // Everything has been deleted
        if (!this.running) return;
      }
      this.#book(this.#index++);
    }
  }

  #book(index) {
    const steps = this.#steps;
    const { column, beats, notes } = steps[index];
    const { sound, metronome } = this.#options();
    const beat = 60 / this.#bpm;
    const at = Math.max(this.#next, this.#player.context.currentTime);
    for (const note of notes) this.#player.strike(note, note.length * beat, sound, at);
    this.#booked.push({ time: at, report: () => this.#events.onStep(column, index, steps) });
    if (metronome) this.#click(metronome, at, beats, beat);
    this.#clicked += beats;
    this.#next = at + beats * beat;
  }

  /** Books the clicks that fall within a step. */
  #click({ unit, parts, accents }, at, beats, beat) {
    const every = unit / parts;
    for (let i = Math.ceil(this.#clicked / every - ROUNDING); i * every < this.#clicked + beats - ROUNDING; i++) {
      const time = at + (i * every - this.#clicked) * beat;
      const count = Math.floor(i / parts);
      const place = count % accents.length;
      if (accents[place] !== 'silent') this.#clicker.click(i % parts ? 'part' : accents[place], time, count);
      if (i % parts === 0) {
        this.#booked.push({ time, report: () => this.#events.onBeat(place) });
        this.#beats.push({ time, beat: place, count: this.#count++, length: unit * beat });
      }
    }
  }

  /** The end was reached. The last notes are left to ring. */
  #finish() {
    clearInterval(this.#timer);
    this.#timer = null;
    this.#booked = [];
    this.#beats = [];
    this.#events.onEnd();
  }
}
