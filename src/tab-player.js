// Plays steps, such as those of a tab, in time. Notes are booked on the audio clock a little ahead, so
// they stay exact however busy the rest of the app is.

const CHECK_MS = 25; // Time between looks at what to book next
const AHEAD = 0.15; // Seconds booked in advance
const ROUNDING = 1e-6; // Thirds of a beat do not add up exactly
const LEAST = 0.08; // Seconds that must be left of a note to strike it again
const KEPT = 8; // Seconds for which the steps that were booked are remembered
const LEAD_IN = 0.1; // Seconds from pressing play to the first step

/** The speed for the next time through. now is 0 for the first. */
export function nextSpeed(now, { from, by, percent, to }) {
  if (now === 0) return from;
  const step = percent ? Math.max(1, Math.round((now * by) / 100)) : by;
  return Math.max(now, Math.min(to, now + step));
}

const ends = (steps) => { // When each step ends, in beats from the first
  let end = 0;
  return steps.map(({ beats }) => { end += beats; return end; });
};

/** The step that sounds some beats after the first: the last one that has begun by then. */
export function stepAt(steps, beats) {
  const found = ends(steps).findIndex((end) => end > beats + ROUNDING);
  return found < 0 ? Math.max(0, steps.length - 1) : found;
}

/** How many beats come before a step. */
export const beatsBefore = (steps, index) => steps.slice(0, index).reduce((sum, { beats }) => sum + beats, 0);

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
  #sounded = []; // The steps booked lately: { steps, index, time }, time being when each is due
  #booked = []; // What to report, and when: { time, report }
  #clicker;
  #beats = []; // Of the metronome, booked and not yet over: { time, beat, count, length }
  #count = 0; // Of those since the start
  #clicked = 0; // How far the metronome is, in quarter notes since the start of a bar

  /**
   * events has onStep(column, index, steps), as each step is heard; onPass(bpm),
   * as each time through begins or the speed changes; onBeat(beat), as the metronome
   * is heard; onWait(left), for every beat or second before it begins, of how many are
   * left; and onEnd(). clicker is what the metronome plays through.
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
   * from, { index, bpm }, or null for the beginning. wait is how long to wait first: { count, seconds }, the
   * last being for each, or null.
   */
  async start(options, from = null, wait = null) {
    this.stop();
    const run = this.#run;
    this.#options = options;
    this.#bpm = 0;
    await this.#player.prepare(options().sound);
    if (run !== this.#run) return;
    this.#next = this.#player.context.currentTime + LEAD_IN;
    for (let left = wait?.count ?? 0; left > 0; left--) {
      this.#booked.push({ time: this.#next, report: () => this.#events.onWait(left) });
      this.#next += wait.seconds;
    }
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
    this.#sounded = [];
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

  /**
   * Goes over to other steps at once, for the same music changed in some way, such as to another key. What is
   * sounding is struck again as it is now, and it carries on in time.
   */
  refresh() {
    if (!this.running) return;
    const { steps, sound } = this.#options();
    if (!steps.length) return;
    const now = this.#player.context.currentTime;
    const beat = 60 / this.#bpm;
    this.#player.stop();
    const sounded = this.#sounded;
    this.#sounded = [];
    for (const entry of sounded) {
      const from = beatsBefore(entry.steps, entry.index);
      const until = from + entry.steps[entry.index].beats;
      // There may be more or fewer steps in the same time
      let at = 0;
      steps.forEach((step, index) => {
        if (at > from - ROUNDING && at < until - ROUNDING) this.#sound(steps, index, entry.time + (at - from) * beat, now, sound, beat);
        at += step.beats;
      });
    }
    if (this.#next !== null) {
      const due = beatsBefore(this.#steps, this.#index);
      const starts = steps.map((_, index) => beatsBefore(steps, index));
      const index = starts.findIndex((start) => start > due - ROUNDING);
      const total = beatsBefore(steps, steps.length);
      const wait = (index < 0 ? total : starts[index]) - due; // Some of a longer step may be left
      if (wait > ROUNDING) {
        const { metronome } = this.#options();
        if (metronome) this.#click(metronome, this.#next, wait, beat);
        this.#clicked += wait;
        this.#next += wait * beat;
      }
      this.#index = index < 0 ? steps.length : index;
    }
    this.#steps = steps;
    this.#booked = this.#booked.filter(({ report }) => !report.step);
    for (const { index, time } of this.#sounded.filter((entry, i, all) => entry.time > now || i === all.findLastIndex((other) => other.time <= now))) {
      this.#report(steps, index, time);
    }
    this.#booked.sort((a, b) => a.time - b.time);
  }

  /** Strikes the notes of a step that was booked before, for as long as is left of them. */
  #sound(steps, index, time, now, sound, beat) {
    this.#sounded.push({ steps, index, time });
    for (const note of steps[index].notes) {
      const left = time + note.length * beat - Math.max(time, now);
      if (left > LEAST) this.#player.strike(note, left, sound, Math.max(time, now));
    }
  }

  #report(steps, index, time) {
    this.#booked.push({ time, report: Object.assign(() => this.#events.onStep(steps[index].column, index, steps), { step: true }) });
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
    const { beats, notes } = steps[index];
    const { sound, metronome } = this.#options();
    const beat = 60 / this.#bpm;
    const at = Math.max(this.#next, this.#player.context.currentTime);
    for (const note of notes) this.#player.strike(note, note.length * beat, sound, at);
    this.#sounded = [...this.#sounded.filter(({ time }) => time > at - KEPT), { steps, index, time: at }];
    this.#report(steps, index, at);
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
