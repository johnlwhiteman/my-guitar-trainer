// Finds the ways to play a chord on an instrument, with a finger for every note.

const HIGHEST = 17; // The last fret looked at
const REACH = 3; // Frets from the first finger to the last
const OPEN_FIRST = 3; // Open strings go with frets from here down...
const OPEN_LAST = 4; // ...to here
const DIP = 0.5; // How much lower than the last one a way may sound, in semitones on average
const MOST = 14; // Ways to show

/**
 * The ways to play a chord, going up the fretboard and also up in sound. Each is
 * { frets, fingers, barres, first, midis }. frets and fingers have one for each string, from
 * string 1: null for a string that is not played, and 0 for an open one. barres are
 * { finger, fret, from, to }, in strings. first is the lowest fret pressed, or 0. With fits, only ways that it is
 * true of, and with anyBass, those with any of its notes as the lowest.
 */
export function findVoicings(chord, { strings, frets: last, fits = () => true, anyBass = false }) {
  const count = strings.length;
  const open = strings.map(({ midi }) => midi);
  const step = (string, fret) => (((open[string] + fret - chord.tonic) % 12) + 12) % 12;
  const allowed = new Set([...chord.steps, ...(chord.bass === null ? [] : [(chord.bass - chord.tonic + 12) % 12])]);
  // The last string of a ukulele is not its lowest, so it makes no bass
  const lowBass = open.every((midi, i) => i === 0 || midi < open[i - 1]);
  const bass = chord.bass === null ? 0 : (chord.bass - chord.tonic + 12) % 12;
  // With too few strings for all of it, the root is left to the rest of the band
  const rootless = chord.needed.length > count;
  const needed = rootless ? chord.needed.filter((wanted) => wanted !== 0) : chord.needed;
  const fewest = lowBass ? Math.min(count, Math.max(chord.steps.length !== 2 && count > 4 ? 4 : 3, needed.length)) : count;

  const isPower = chord.steps.length === 2;
  const best = new Map(); // By where it is and its lowest string
  const top = Math.min(HIGHEST, last);
  for (let first = 0; first <= top - 2; first++) {
    const choices = open.map((_, string) => {
      const list = [null];
      if (first <= OPEN_FIRST && allowed.has(step(string, 0))) list.push(0);
      for (let fret = Math.max(1, first); fret <= Math.min(top, first + REACH); fret++) if (allowed.has(step(string, fret))) list.push(fret);
      return list;
    });
    const frets = Array(count).fill(null);
    const go = (string) => {
      if (string < 0) {
        take(frets, first);
        return;
      }
      for (const fret of choices[string]) {
        frets[string] = fret;
        go(string - 1);
      }
    };
    go(count - 1);
  }

  function take(frets, first) {
    const played = frets.flatMap((fret, string) => (fret === null ? [] : [string]));
    if (played.length < fewest) return;
    const pressed = frets.filter((fret) => fret > 0);
    if ((pressed.length ? Math.min(...pressed) : 0) !== first) return; // Found from another place
    const [high, low] = [played[0], played.at(-1)];
    const inside = low - high + 1 - played.length;
    if (inside > (isPower ? 0 : 1)) return;
    const steps = played.map((string) => step(string, frets[string]));
    const lowest = played.reduce((a, b) => (open[b] + frets[b] < open[a] + frets[a] ? b : a));
    if (lowBass && !rootless && !anyBass && steps[played.indexOf(lowest)] !== bass) return;
    if (!needed.every((wanted) => steps.includes(wanted))) return;
    if (isPower && lowBass && (played.length !== 3 || high < count - 5)) return;
    if (frets.includes(0) && Math.max(...frets) > OPEN_LAST) return;
    const hand = findFingers(frets);
    if (!hand || !fits({ frets, barres: hand.barres })) return;

    const times = (wanted) => steps.filter((s) => s === wanted).length;
    const third = chord.steps.find((s) => s === 3 || s === 4);
    const colour = chord.steps.filter((s) => s !== 0 && s !== 7 && s !== third);
    const score = played.length * 2 - inside * 3 - (isPower ? -high : high) * 0.8 - hand.used * 0.7
      - (pressed.length ? Math.max(...pressed) - Math.min(...pressed) : 0) * 0.8
      + chord.steps.filter((s) => steps.includes(s)).length * 0.8
      - (third === undefined ? 0 : Math.max(0, times(third) - 1) * 0.6)
      - colour.reduce((sum, s) => sum + Math.max(0, times(s) - 1) * (chord.steps.length > 3 ? 1.5 : 0.6), 0)
      - hand.barres.length * 0.4 - hand.barres.filter(({ finger }) => finger > 1).length * 1.5
      + frets.filter((fret) => fret === 0).length * 0.5;
    const key = `${first} ${low}`;
    if (score > (best.get(key)?.score ?? -Infinity)) {
      const midis = frets.map((fret, string) => (fret === null ? null : open[string] + fret));
      best.set(key, {
        frets: [...frets], fingers: hand.fingers, barres: hand.barres, first, midis, score,
        height: played.reduce((sum, string) => sum + midis[string], 0) / played.length,
      });
    }
  }
  return climb([...best.values()]).map(({ frets, fingers, barres, first, midis }) => ({ frets, fingers, barres, first, midis }));
}

/**
 * The ways to play a chord of three notes with each of them once, on three strings next to each other: the lowest of
 * every inversion there, from the thickest strings to the thinnest. They are as from findVoicings().
 */
export function findTriads({ steps, tonic }, { strings, frets: last }) {
  const found = [];
  for (let high = strings.length - 3; high >= 0; high--) {
    const some = [high, high + 1, high + 2];
    const ways = new Map(); // By the note on the thickest of them
    for (const a of steps) for (const b of steps) for (const c of steps) {
      if (new Set([a, b, c]).size < 3) continue;
      const lowest = [a, b, c].map((step, i) => (((tonic + step - strings[some[i]].midi) % 12) + 12) % 12);
      for (const more of Array.from({ length: 27 }, (_, i) => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)])) {
        const three = lowest.map((fret, i) => fret + 12 * more[i]);
        const pressed = three.filter((fret) => fret > 0);
        const first = pressed.length ? Math.min(...pressed) : 0;
        const midis = three.map((fret, i) => strings[some[i]].midi + fret);
        if (Math.max(...three) > last || (pressed.length && Math.max(...pressed) - first > REACH)) continue;
        if (three.includes(0) && Math.max(...three) > OPEN_LAST) continue;
        if (Math.max(...midis) - Math.min(...midis) >= 12) continue; // As close together as they can be
        const place = Math.max(...three);
        if (place >= (ways.get(c)?.place ?? Infinity)) continue;
        const all = (values) => strings.map((_, string) => (some.includes(string) ? values[string - high] : null));
        const hand = findFingers(all(three));
        if (hand) ways.set(c, { place, way: { frets: all(three), fingers: hand.fingers, barres: hand.barres, first, midis: all(midis) } });
      }
    }
    found.push(...[...ways.values()].sort((x, y) => x.place - y.place).map(({ way }) => way));
  }
  return found;
}

/** Of all ways, the best row of them in which each is no lower than the last, on the neck and in sound. */
function climb(all) {
  const isOpen = ({ frets }) => (frets.includes(0) ? 0 : 1);
  const sorted = all.sort((a, b) => a.first - b.first || isOpen(a) - isOpen(b) || a.height - b.height);
  const good = Math.max(...sorted.map(({ score }) => score));
  const worth = ({ score }) => Math.max(0.1, score - good + 7);
  const rows = [];
  sorted.forEach((voicing, i) => {
    let [value, before] = [0, -1];
    for (let j = 0; j < i; j++) if (sorted[j].height <= voicing.height + DIP && rows[j].value > value) [value, before] = [rows[j].value, j];
    rows.push({ value: value + worth(voicing), before });
  });
  const row = [];
  let at = rows.reduce((most, { value }, i) => (value > (rows[most]?.value ?? 0) ? i : most), -1);
  while (at >= 0) {
    row.unshift(sorted[at]);
    at = rows[at].before;
  }
  while (row.length > MOST) row.splice(row.indexOf(row.reduce((a, b) => (b.score < a.score ? b : a))), 1);
  return row;
}

/** Fingers that lie over more than one string, as { finger, fret, from, to }, from what each presses. */
export function findBarres(frets, fingers) {
  return [1, 2, 3, 4].flatMap((finger) => {
    const strings = fingers.flatMap((other, string) => (other === finger ? [string] : []));
    const [from, to] = [strings[0], strings.at(-1)];
    const fret = frets[from];
    return strings.length > 1 && strings.every((string) => frets[string] === fret) ? [{ finger, fret, from, to }] : [];
  });
}

/** Which finger goes where, as { fingers, barres, used }, or null if four are not enough. */
export function findFingers(frets) {
  const pressed = frets.flatMap((fret, string) => (fret > 0 ? [{ fret, string }] : []));
  const fingers = frets.map((fret) => (fret === null ? null : 0));
  if (!pressed.length) return { fingers, barres: [], used: 0 };
  // From the nut up, and from the thickest string
  pressed.sort((a, b) => a.fret - b.fret || b.string - a.string);
  const first = pressed[0].fret;
  const [atFirst, others] = [pressed.filter(({ fret }) => fret === first), pressed.filter(({ fret }) => fret !== first)];
  const covers = (from, to, fret) => frets.slice(from, to + 1).every((other) => other === null || other >= fret);
  const [from, to] = [atFirst.at(-1).string, atFirst[0].string];
  const canBarre = atFirst.length > 1 && covers(from, to, first);
  const barred = canBarre && (pressed.length > 4 || (!frets.includes(0) && others.length > 0) || (atFirst.length > 3));
  const barres = barred ? [{ finger: 1, fret: first, from, to }] : [];
  const groups = barred ? [atFirst] : atFirst.map((note) => [note]);
  groups.push(...others.map((note) => [note]));
  // One finger can also lie over neighbours further up
  if (groups.length > 4) {
    for (const fret of new Set(others.map((note) => note.fret))) {
      const same = others.filter((note) => note.fret === fret);
      // The longest row of neighbours
      const runs = same.reduce((all, note) => {
        if (all.at(-1)?.at(-1).string === note.string + 1) all.at(-1).push(note);
        else all.push([note]);
        return all;
      }, []);
      const run = runs.reduce((a, b) => (b.length > a.length ? b : a));
      if (run.length < 2 || groups.length - run.length + 1 > 4) continue;
      groups.splice(groups.findIndex(([note]) => note === run[0]), run.length, run);
      barres.push({ finger: null, fret, from: run.at(-1).string, to: run[0].string });
      break;
    }
  }
  if (groups.length > 4) return null;
  let finger = 0;
  groups.forEach((group, i) => {
    // The finger over that fret, but leaving enough for the rest
    finger = Math.min(Math.max(finger + 1, group[0].fret - first + 1), 4 - (groups.length - 1 - i));
    for (const { string } of group) fingers[string] = finger;
    for (const barre of barres) if (barre.finger === null && barre.fret === group[0].fret && group.length > 1) barre.finger = finger;
  });
  // The little finger is too short to lie over three
  if (barres.some((barre) => barre.finger === 4 && barre.to - barre.from > 1)) return null;
  return { fingers, barres, used: groups.length };
}
