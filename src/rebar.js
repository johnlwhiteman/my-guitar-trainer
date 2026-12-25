// Moves the barlines of a tab when its time signature changes, so that every bar has the
// beats of the new one. The notes stay in the same order, each as long as before.

import { HIDDEN, isBlank, lines } from './tab.js';
import { barBeats, bars, columnBeats } from './tab-time.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;
const isPlain = ({ bar }) => bar === '|' || bar === HIDDEN;

/** The tab with another signature. Bars that did not fit the old one are left as they are. */
export function withSignature(tab, signature) {
  const after = { ...tab, signature };
  const [was, now] = [barBeats(tab), barBeats(after)];
  if (!was || !now || near(was, now)) return after;
  const all = bars(tab).filter(({ closed }) => closed);
  const lengths = columnBeats(tab).filter((length) => length > 0);
  const length = lengths[0];
  if (!all.length || !lengths.every((other) => near(other, length))) return after;
  const [before, size] = [Math.round(was / length), Math.round(now / length)];
  if (size < 1 || !near(size * length, now)) return after; // Its beats do not fit the columns
  // Only the first may be short, as a pick-up, and the last
  const fits = (bar, i) => bar.columns.length === before || ((i === 0 || i === all.length - 1) && bar.columns.length < before);
  if (!all.every(fits)) return after;
  const pickUp = all.length > 1 && all[0].columns[0] === 0 && all[0].columns.length < Math.min(before, size) ? all[0].columns.length : 0;

  const height = tab.columns.find(({ cells }) => cells).cells.length;
  const empty = () => ({ cells: Array(height).fill(null), above: [] });
  const columns = [];
  const starts = [];
  for (const { from, to } of lines(tab)) {
    starts.push(columns.length);
    // Repeats and double barlines stay where they are, and what is between them is done apart
    let part = [];
    for (let i = from; i <= to + 1; i++) {
      const column = i > to ? null : tab.columns[i];
      if (column && (!column.bar || isPlain(column))) {
        part.push(column);
        continue;
      }
      if (part.length) columns.push(...lay(part, size, columns.length === 0 ? pickUp : 0, column !== null, empty));
      if (column) columns.push(column);
      part = [];
    }
  }
  return { ...after, columns, starts };
}

/** Puts notes in bars of a size. ended is whether a barline of another kind follows. */
function lay(part, size, pickUp, ended, empty) {
  const old = part.filter(isPlain);
  if (!old.length && !ended) return part; // No bars yet
  const notes = part.filter(({ bar }) => !bar);
  const closed = ended || part.at(-1).bar;
  const written = notes.findLastIndex((column) => !isBlank(column)) + 1;
  // Where each old bar begins, counted in notes
  const begins = [];
  let count = 0;
  part.forEach((column, i) => {
    if (column.bar) return;
    if (i === 0 || part[i - 1].bar) begins.push(count);
    count++;
  });
  const empties = begins.slice(0, closed ? undefined : old.length).filter((begin) => begin >= Math.max(written, pickUp)).length;
  const start = pickUp ? [notes.slice(0, pickUp)] : [];
  const rest = Math.max(0, written - pickUp);
  // As many bars as the notes need, and as many empty ones after them as before
  const number = (closed || empties ? Math.ceil(rest / size) : Math.floor(rest / size)) + empties;
  for (let i = 0; i < number; i++) {
    const from = pickUp + i * size;
    const bar = notes.slice(from, from + size);
    while (bar.length < size) bar.push(empty());
    start.push(bar);
  }
  const usual = old[0]?.bar ?? '|';
  const laid = start.flatMap((bar, i) => {
    const last = i === start.length - 1;
    if (last && ended) return bar;
    return [...bar, { bar: last && closed ? '|' : old[i]?.bar ?? usual }];
  });
  if (closed) return laid;
  const left = notes.slice(pickUp + number * size, Math.max(written, pickUp + number * size + 1));
  return [...laid, ...(left.length ? left : [empty()])];
}
