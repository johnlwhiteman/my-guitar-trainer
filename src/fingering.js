// Finds where on the neck to play what was heard: a string and a fret for every note, near
// those before and after it, and shapes for chords.

import { chordsIn, nameNotes } from './chords.js';
import { findFingers, findVoicings } from './voicings.js';

const KINDS = ['', 'm', '5', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', '6', 'dim', 'aug']; // Of the chords to know the shapes of, the usual ones first
const REACH = 4; // Frets from the first finger to the last
const MISSED = 0.75; // How bad it is that a note of a shape was not heard...
const EXTRA = 0.9; // ...and that a note was heard that is not in it
const MOST_WAYS = 24; // To play one thing, that are looked at

export class Fingering {
  #strings;
  #frets;
  #capo;
  #shapes = null;
  #known = new Map(); // Ways found before, by the notes

  /** instrument is from setUp(). Frets are counted from its capo. */
  constructor({ strings, frets, capo }) {
    this.#strings = strings.map(({ midi }) => midi + capo);
    this.#frets = frets - capo;
    this.#capo = capo;
  }

  /**
   * Fingers for a list of { time, midis }, in order: { time, midis, frets, chord }, frets being by
   * string from string 1, and null where nothing is played. chord is a name, or ''. What
   * cannot be played at all is left out. exact is for notes that are known and not only heard, all of which are needed.
   */
  finger(events, exact = false) {
    const all = events.map(({ time, midis }) => ({ time, midis, ways: exact ? this.#placesFor([...midis].sort((a, b) => b - a)) : this.#waysFor(midis) })).filter(({ ways }) => ways.length);
    // The cheapest path through all of them
    let before = null;
    const steps = all.map(({ ways, time }) => {
      const now = ways.map((way) => {
        let best = { cost: way.cost, from: -1 };
        before?.ways.forEach((other, i) => {
          // There is time to move in a pause
          const pause = Math.min(1, Math.max(0.35, 1.2 - (time - before.time)));
          const cost = before.costs[i].cost + way.cost + distance(before.costs[i].hand ?? other.hand, way.hand) * pause;
          if (i === 0 || cost < best.cost) best = { cost, from: i };
        });
        // An open string leaves the hand where it is
        const hand = way.hand ?? (best.from < 0 ? null : before.costs[best.from].hand);
        return { ...best, hand };
      });
      before = { ways, costs: now, time };
      return before;
    });
    let at = steps.length ? argMin(steps.at(-1).costs.map(({ cost }) => cost)) : -1;
    const chosen = [];
    for (let i = steps.length - 1; i >= 0; i--) {
      chosen.unshift(steps[i].ways[at]);
      at = steps[i].costs[at].from;
    }
    return chosen.map(({ frets, chord }, i) => ({ time: all[i].time, midis: all[i].midis, frets, chord }));
  }

  #waysFor(midis) {
    const key = midis.join();
    if (!this.#known.has(key)) this.#known.set(key, this.#findWays(midis));
    return this.#known.get(key);
  }

  #findWays(midis) {
    if (midis.length >= 3) {
      const shape = this.#shapeOf(midis);
      if (shape) return [shape];
    }
    const [lowest, highest] = [Math.min(...this.#strings), Math.max(...this.#strings) + this.#frets];
    let wanted = midis.filter((midi) => midi >= lowest && midi <= highest).sort((a, b) => b - a);
    while (wanted.length) {
      const ways = this.#placesFor(wanted);
      if (ways.length) return ways.map((way) => ({ ...way, chord: midis.length >= 3 ? this.#nameOf(wanted) : '' }));
      wanted = wanted.toSpliced(Math.floor(wanted.length / 2), 1); // One in the middle is missed least
    }
    return [];
  }

  /** Chords are called by their shape, whatever the capo makes of them. */
  #nameOf(midis) {
    return nameNotes(midis.map((midi) => midi - this.#capo))?.name ?? '';
  }

  /** The shape of a chord that what was heard must be, or null. Some of a chord is easily missed. */
  #shapeOf(midis) {
    this.#shapes ??= chordsIn('all').filter(({ kind }) => KINDS.includes(kind))
      .flatMap((chord) => findVoicings(chord, { strings: this.#strings.map((midi) => ({ midi })), frets: this.#frets })
        .map(({ frets, midis: notes, first }) => ({ frets, first, rare: KINDS.indexOf(chord.kind), notes: notes.filter((midi) => midi !== null) })));
    const heard = new Set(midis);
    let best = null;
    for (const { frets, notes, first, rare } of this.#shapes) {
      const both = notes.filter((midi) => heard.has(midi)).length;
      if (both < 3) continue;
      const [missed, extra] = [new Set(notes).size - both, heard.size - both];
      if (missed > 2 || extra > 1) continue;
      const cost = missed * MISSED + extra * EXTRA + rare * 0.03 + first * 0.01;
      if (!best || cost < best.cost) best = { cost, frets, notes, hand: first || null };
    }
    return best && { ...best, chord: this.#nameOf(best.notes) };
  }

  /** Every way to play some notes at once, from the highest down, that a hand can reach. */
  #placesFor(midis) {
    const count = this.#strings.length;
    const found = [];
    const frets = Array(count).fill(null);
    const go = (i) => {
      if (i === midis.length) {
        const pressed = frets.filter((fret) => fret > 0);
        const [low, high] = [Math.min(...pressed), Math.max(...pressed)];
        if (pressed.length && high - low > REACH) return;
        const hand = midis.length > 2 ? findFingers(frets) : null;
        if (midis.length > 2 && !hand) return;
        found.push({
          frets: [...frets], hand: pressed.length ? low : null,
          // High up the neck is only for what cannot be played further down
          cost: (pressed.length ? low * 0.06 + (high - low) * 0.15 + Math.max(0, high - 12) * 0.3 : 0) + (hand?.used ?? 0) * 0.05,
        });
        return;
      }
      for (let string = 0; string < count; string++) {
        const fret = midis[i] - this.#strings[string];
        if (frets[string] !== null || fret < 0 || fret > this.#frets) continue;
        frets[string] = fret;
        go(i + 1);
        frets[string] = null;
      }
    };
    go(0);
    return found.sort((a, b) => a.cost - b.cost).slice(0, MOST_WAYS);
  }
}

/** How hard it is to move the hand from one fret to another. Four frets are within reach. */
function distance(from, to) {
  if (from === null || to === null) return 0;
  const away = Math.abs(to - from);
  return away <= 2 ? away * 0.15 : away * 0.4;
}

const argMin = (values) => values.indexOf(Math.min(...values));
