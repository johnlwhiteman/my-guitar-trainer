// Works out how long each column of a tab lasts, in quarter notes.
//
// Without a signature, a column is an eighth note. With one, the columns between
// two barlines share out the bar evenly, so a bar of 4/4 can be written as 4, 8 or
// 16 columns, or as 12 for triplets.

const USUAL = 0.5;
const NOTES = [4, 2, 1, 0.5, 0.25, 0.125]; // What a column can be...
const LENGTHS = [...NOTES, ...NOTES.map((beats) => beats / 3)]; // ...or a third of
const near = (a, b) => Math.abs(a - b) < 1e-6;

/** The length of a bar, or null without a signature. */
export function barBeats({ signature }) {
  if (!signature) return null;
  const [beats, unit] = signature.split('/').map(Number);
  return (beats * 4) / unit;
}

/** The columns between barlines: { columns, closed }, closed if a barline follows. */
export function bars({ columns }) {
  const all = [];
  let current = [];
  columns.forEach((column, i) => {
    if (!column.bar) current.push(i);
    else {
      if (current.length) all.push({ columns: current, closed: true });
      current = [];
    }
  });
  if (current.length) all.push({ columns: current, closed: false });
  return all;
}

/** The length of every column. Barlines have none. */
export function columnBeats(tab) {
  const full = barBeats(tab);
  const lengths = tab.columns.map(() => 0);
  const all = bars(tab);
  const share = ({ columns, closed }) => (closed && full ? LENGTHS.find((length) => near(length, full / columns.length)) : undefined);
  let last = USUAL;
  let early = 0; // How long a pick-up is
  all.forEach((bar, i) => {
    let length = share(bar);
    // A first bar much shorter than the next is a pick-up, in the same notes
    if (i === 0 && all[1] && bar.columns.length < all[1].columns.length / 2) {
      length = share(all[1]) ?? length;
      early = bar.columns.length * length;
    }
    // The last bar can make up for it, by being that much shorter
    if (early && i === all.length - 1 && near(bar.columns.length * last, full - early)) length = last;
    // A bar that does not add up, or is not finished, goes on as the last one did
    last = length ?? last;
    for (const column of bar.columns) lengths[column] = last;
  });
  return lengths;
}

/**
 * The beats that begin within each column, as lists of { beat, at }: its number in the
 * bar, from 1, and how far through the column it is, from 0 to 1. There are none
 * without a signature. Notes that go on without a barline are counted from 1 again.
 */
export function beatMarks(tab) {
  const marks = tab.columns.map(() => []);
  if (!tab.signature) return marks;
  const [count, unit] = tab.signature.split('/').map(Number);
  const beat = 4 / unit;
  const lengths = columnBeats(tab);
  for (const { columns } of bars(tab)) {
    let from = placeInBar(tab, columns[0]);
    for (const column of columns) {
      const to = from + lengths[column];
      for (let n = Math.ceil(from / beat - 1e-6); n * beat < to - 1e-6; n++) {
        const at = (n * beat - from) / lengths[column];
        marks[column].push({ beat: (n % count) + 1, at: at < 1e-6 ? 0 : at }); // Thirds do not add up exactly
      }
      from = to;
    }
  }
  return marks;
}

/** How far into its bar a column is, in quarter notes. 0 if there is no signature. */
export function placeInBar(tab, column) {
  const full = barBeats(tab);
  const bar = bars(tab).find(({ columns }) => columns.includes(column));
  if (!full || !bar) return 0;
  const lengths = columnBeats(tab);
  const total = (columns) => columns.reduce((sum, i) => sum + lengths[i], 0);
  const before = total(bar.columns.slice(0, bar.columns.indexOf(column)));
  // A short bar at the very start leads into the next, so it ends on time instead
  const late = bar.closed && bar.columns[0] === 0 ? Math.max(0, full - total(bar.columns)) : 0;
  return late + before;
}
