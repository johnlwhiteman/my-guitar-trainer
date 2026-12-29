// The chords there are, by name: what notes are in each, and how to find one from what is typed.

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Every root, as { name, tonic }. Where one has two names, the usual one comes first. */
export const ROOTS = [
  ['C'], ['C♯', 'D♭'], ['D'], ['E♭', 'D♯'], ['E'], ['F'], ['F♯', 'G♭'], ['G'], ['A♭', 'G♯'], ['A'], ['B♭', 'A♯'], ['B'],
].map((names, tonic) => ({ names, tonic }));

// Each kind: what goes after the root, its name in full, its notes as semitones over the
// root, with ? after one that can be left out, and other ways to write it
export const KINDS = [
  ['', 'Major', '0 4 7', 'maj major M'],
  ['m', 'Minor', '0 3 7', 'min minor -'],
  ['7', 'Dominant 7th', '0 4 7? 10', 'dom7 dom'],
  ['maj7', 'Major 7th', '0 4 7? 11', 'M7 Δ Δ7 ma7 major7'],
  ['m7', 'Minor 7th', '0 3 7? 10', 'min7 -7 minor7'],
  ['5', 'Power Chord', '0 7', 'power no3'],
  ['6', 'Major 6th', '0 4 7? 9', 'maj6 M6 add6'],
  ['m6', 'Minor 6th', '0 3 7? 9', 'min6 -6'],
  ['6/9', '6th Add 9th', '0 4 7? 9 2', '69 maj69'],
  ['m6/9', 'Minor 6th Add 9th', '0 3 7? 9 2', 'm69 min69'],
  ['m(maj7)', 'Minor Major 7th', '0 3 7? 11', 'mmaj7 mM7 minmaj7 -maj7 -Δ7'],
  ['dim', 'Diminished', '0 3 6', '° o mb5'],
  ['dim7', 'Diminished 7th', '0 3 6 9', '°7 o7'],
  ['m7♭5', 'Half Diminished', '0 3 6 10', 'ø ø7 min7b5 -7b5 halfdim'],
  ['aug', 'Augmented', '0 4 8', '+ #5 maj#5'],
  ['aug7', 'Augmented 7th', '0 4 8 10', '7#5 +7 7+'],
  ['maj7♯5', 'Major 7th Sharp 5', '0 4 8 11', 'M7#5 augmaj7 +maj7'],
  ['♭5', 'Major Flat 5', '0 4 6', 'majb5'],
  ['7♭5', '7th Flat 5', '0 4 6 10', 'dom7b5'],
  ['maj7♭5', 'Major 7th Flat 5', '0 4 6 11', 'M7b5'],
  ['sus2', 'Suspended 2nd', '0 2 7', '2'],
  ['sus4', 'Suspended 4th', '0 5 7', 'sus 4'],
  ['sus2sus4', 'Suspended 2nd and 4th', '0 2 5 7', 'sus24 sus4sus2'],
  ['7sus2', '7th Suspended 2nd', '0 2 7 10', ''],
  ['7sus4', '7th Suspended 4th', '0 5 7? 10', '7sus'],
  ['maj7sus2', 'Major 7th Suspended 2nd', '0 2 7 11', 'M7sus2'],
  ['maj7sus4', 'Major 7th Suspended 4th', '0 5 7 11', 'M7sus4'],
  ['add9', 'Add 9th', '0 4 7? 2', 'add2'],
  ['m(add9)', 'Minor Add 9th', '0 3 7? 2', 'madd9 madd2'],
  ['add11', 'Add 11th', '0 4 7? 5', 'add4'],
  ['m(add11)', 'Minor Add 11th', '0 3 7? 5', 'madd11 madd4'],
  ['add♯11', 'Add Sharp 11th', '0 4 7? 6', 'add#4'],
  ['9', 'Dominant 9th', '0 4 7? 10 2', 'dom9'],
  ['maj9', 'Major 9th', '0 4 7? 11 2', 'M9 Δ9 major9'],
  ['m9', 'Minor 9th', '0 3 7? 10 2', 'min9 -9 minor9'],
  ['m(maj9)', 'Minor Major 9th', '0 3 7? 11 2', 'mmaj9 mM9'],
  ['9sus4', '9th Suspended 4th', '0 5 7? 10 2', '9sus'],
  ['m9♭5', 'Minor 9th Flat 5', '0 3 6 10 2', 'ø9'],
  ['9♯5', '9th Sharp 5', '0 4 8 10 2', '+9 aug9'],
  ['9♭5', '9th Flat 5', '0 4 6 10 2', ''],
  ['11', 'Dominant 11th', '0? 4? 7? 10 2 5', 'dom11'],
  ['maj11', 'Major 11th', '0 4 7? 11 2? 5', 'M11'],
  ['m11', 'Minor 11th', '0 3 7? 10 2? 5', 'min11 -11'],
  ['13', 'Dominant 13th', '0 4 7? 10 2? 9', 'dom13'],
  ['maj13', 'Major 13th', '0 4 7? 11 2? 9', 'M13'],
  ['m13', 'Minor 13th', '0 3 7? 10 2? 9', 'min13 -13'],
  ['13sus4', '13th Suspended 4th', '0 5 7? 10 2? 9', '13sus'],
  ['7♭9', '7th Flat 9', '0 4 7? 10 1', 'dom7b9'],
  ['7♯9', '7th Sharp 9', '0 4 7? 10 3', 'dom7#9 hendrix'],
  ['7♯11', '7th Sharp 11', '0 4 7? 10 6', ''],
  ['maj7♯11', 'Major 7th Sharp 11', '0 4 7? 11 6', 'M7#11 lydian'],
  ['7♭13', '7th Flat 13', '0 4 7? 10 8', ''],
  ['9♯11', '9th Sharp 11', '0 4 7? 10 2 6', ''],
  ['maj9♯11', 'Major 9th Sharp 11', '0 4 7? 11 2 6', 'M9#11'],
  ['7♯5♯9', '7th Sharp 5 Sharp 9', '0 4 8 10 3', '7alt alt aug7#9'],
  ['7♯5♭9', '7th Sharp 5 Flat 9', '0 4 8 10 1', 'aug7b9'],
  ['7♭5♭9', '7th Flat 5 Flat 9', '0 4 6 10 1', ''],
  ['7♭5♯9', '7th Flat 5 Sharp 9', '0 4 6 10 3', ''],
  ['7sus4♭9', '7th Suspended 4th Flat 9', '0 5 7? 10 1', '7susb9 phrygian'],
  ['13♭9', '13th Flat 9', '0 4 7? 10 1 9', ''],
  ['13♯11', '13th Sharp 11', '0 4 7? 10 6 9', ''],
].map(([symbol, name, notes, others]) => {
  const steps = notes.split(' ');
  return {
    symbol, name,
    steps: steps.map((step) => parseInt(step, 10)),
    needed: steps.filter((step) => !step.endsWith('?')).map(Number),
    others: others.split(' ').filter(Boolean),
  };
});

// What a kind can be looked for under. Some are in more than one
export const CATEGORIES = [
  { id: 'all', name: 'All Chords' },
  { id: 'basic', name: 'Major and Minor', kinds: ['', 'm'] },
  { id: 'triads', name: 'Triads', kinds: ['', 'm', 'dim', 'aug', '♭5'], three: true }, // Played with only their three notes
  { id: 'power', name: 'Power Chords', kinds: ['5'] },
  { id: 'sixths', name: 'Sixths', kinds: ['6', 'm6', '6/9', 'm6/9'] },
  { id: 'sevenths', name: 'Sevenths', kinds: ['7', 'maj7', 'm7', 'm(maj7)', 'dim7', 'm7♭5', 'aug7', 'maj7♯5', '7♭5', 'maj7♭5'] },
  {
    id: 'suspended', name: 'Suspended and Added',
    kinds: ['sus2', 'sus4', 'sus2sus4', '7sus2', '7sus4', 'maj7sus2', 'maj7sus4', '9sus4', '13sus4', 'add9', 'm(add9)', 'add11', 'm(add11)', 'add♯11'],
  },
  { id: 'extended', name: 'Extended', kinds: ['9', 'maj9', 'm9', 'm(maj9)', 'm9♭5', '9sus4', '11', 'maj11', 'm11', '13', 'maj13', 'm13', '13sus4'] },
  {
    id: 'altered', name: 'Altered',
    kinds: ['7♭9', '7♯9', '7♯11', 'maj7♯11', '7♭13', '9♯5', '9♭5', '9♯11', 'maj9♯11', '7♯5♯9', '7♯5♭9', '7♭5♭9', '7♭5♯9', '7sus4♭9', '13♭9', '13♯11'],
  },
  // These are about how it is played
  { id: 'open', name: 'Open Strings', fits: ({ frets }) => frets.includes(0) },
  { id: 'barre', name: 'Barre Chords', fits: ({ barres }) => barres.length > 0 },
  { id: 'slash', name: 'Slash Chords', kinds: ['', 'm', '7', 'maj7', 'm7'] },
];

/** Without what can be written in more than one way. Capital M is major, so it is told from m first. */
const simple = (text) => text.replaceAll('♯', '#').replaceAll('♭', 'b').replace(/M(?!in|AJ|aj)/g, 'maj').toLowerCase()
  .replace(/[\s()]/g, '').replace(/flat/g, 'b').replace(/sharp/g, '#').replace(/major|ma(?=\d)/g, 'maj').replace(/minor/g, 'min').replace(/(\d)(?:th|nd|rd)/g, '$1');

/** Every way to write a kind, the first being its symbol. */
const waysTo = new Map(KINDS.map((kind) => [kind, [...new Set([kind.symbol, ...kind.others, kind.name].map(simple))]]));

const chordOf = (root, kind, bass = null) => ({
  id: `${root.name}${kind.symbol}${bass ? `/${bass.name}` : ''}`,
  name: `${root.name}${kind.symbol}${bass ? `/${bass.name}` : ''}`,
  full: `${root.name} ${kind.name}${bass ? ` with ${bass.name} in the Bass` : ''}`,
  kind: kind.symbol, tonic: root.tonic, root: root.name, steps: kind.steps, needed: kind.needed, bass: bass?.tonic ?? null,
  // What each of its notes is called, by semitones over the root
  notes: new Map([
    ...kind.steps.map((step) => [step, spell(root, step, degreeOf(kind, step))]),
    ...(bass && !kind.steps.includes((bass.tonic - root.tonic + 12) % 12) ? [[(bass.tonic - root.tonic + 12) % 12, bass.name]] : []),
  ]),
});

/** Which note of the scale a step is, counted from 0, as that decides its letter. */
function degreeOf({ symbol, steps }, step) {
  if (step === 3 && steps.includes(4)) return 1; // A sharp 9
  if (step === 6) return symbol.includes('♯11') ? 3 : 4;
  if (step === 8) return symbol.includes('♭13') ? 5 : 4;
  if (step === 9 && symbol === 'dim7') return 6;
  return [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6][step];
}

function spell(root, step, degree) {
  const letter = 'CDEFGAB'[('CDEFGAB'.indexOf(root.name[0]) + degree) % 7];
  const off = ((root.tonic + step - LETTERS[letter] + 18) % 12) - 6;
  return letter + (off > 0 ? '♯'.repeat(off) : '♭'.repeat(-off));
}

/** A note's name at the start of some text: { name, tonic, rest }, or null. */
function readRoot(text) {
  const [, letter, sign, rest] = /^\s*([A-Ga-g])\s*([#♯b♭]|sharp\b|flat\b)?\s*(.*)$/i.exec(text) ?? [];
  if (!letter) return null;
  const step = { '#': 1, '♯': 1, sharp: 1, b: -1, '♭': -1, flat: -1 }[sign?.toLowerCase()] ?? 0;
  return { name: letter.toUpperCase() + { 1: '♯', '-1': '♭', 0: '' }[step], tonic: (LETTERS[letter.toUpperCase()] + step + 12) % 12, rest };
}

/**
 * The chords that go with what is typed, the nearest first: 'Am', 'c sharp minor 7',
 * 'Bb', 'maj7' for every root, or 'C/E'. With nothing typed, those of every root.
 */
export function findChords(text) {
  const typed = text.trim();
  const every = (kinds) => kinds.flatMap((kind) => ROOTS.map(({ names, tonic }) => chordOf({ name: names[0], tonic }, kind)));
  if (!typed) return every(KINDS.slice(0, 2));
  // 'dim' and 'dominant 7' do not begin with a D, nor 'add9' and 'aug' with an A
  const asKind = simple(typed);
  const byKind = asKind.length > 1 ? KINDS.filter((kind) => waysTo.get(kind).some((way) => way.length > 1 && way.startsWith(asKind))) : [];
  const root = readRoot(typed);
  if (!root) return every(byKind);
  // A slash is for a bass note, except in 6/9
  const [, before, under] = /^(.*)\/\s*([A-Ga-g][#♯b♭]?)\s*$/.exec(root.rest) ?? [null, root.rest, null];
  const bass = under && readRoot(under);
  const wanted = simple(before);
  const isMinor = ({ steps }) => steps.includes(3) && !steps.includes(4);
  const plainMinor = /^\s*m(?![a-z])/.test(before);
  const matches = KINDS.map((kind, i) => {
    const ways = waysTo.get(kind);
    if (ways.includes(wanted)) return { kind, i, rank: 0 };
    if (ways.some((way) => way.startsWith(wanted)) && !(plainMinor && !isMinor(kind))) return { kind, i, rank: 1 };
    return null;
  }).filter(Boolean).sort((a, b) => a.rank - b.rank || a.i - b.i);
  const found = matches.map(({ kind }) => chordOf(root, kind, bass && bass.tonic !== root.tonic ? bass : null));
  return bass ? found.slice(0, 1) : [...found, ...(found.length ? [] : every(byKind))];
}

const usualRoot = (tonic) => ({ name: ROOTS[tonic].names[0], tonic });

/** The chords of a category, on one root or on all of them for null. Slash chords have each of their other notes in the bass. */
export function chordsIn(category, tonic = null) {
  const { id, kinds } = CATEGORIES.find((c) => c.id === category);
  const those = KINDS.filter(({ symbol }) => !kinds || kinds.includes(symbol));
  return (tonic === null ? ROOTS.map((root) => root.tonic) : [tonic]).flatMap((t) => those.flatMap((kind) => {
    const root = usualRoot(t);
    const chord = chordOf(root, kind);
    if (id !== 'slash') return [chord];
    return kind.steps.slice(1).map((step) => chordOf(root, kind, { name: chord.notes.get(step), tonic: (t + step) % 12 }));
  }));
}

/** A chord as it sounds some semitones higher, as with a capo. */
export function raised(chord, semitones) {
  if (!semitones) return chord;
  const root = usualRoot((chord.tonic + semitones) % 12);
  const kind = KINDS.find(({ symbol }) => symbol === chord.kind);
  if (chord.bass === null) return chordOf(root, kind);
  const tonic = (chord.bass + semitones) % 12;
  return chordOf(root, kind, { name: chordOf(root, kind).notes.get((tonic - root.tonic + 12) % 12) ?? usualRoot(tonic).name, tonic });
}

/** The name of a chord some semitones higher, or lower if less than 0. Anything else stays as it is. */
export function movedName(name, semitones) {
  const [, root, kind, bass] = /^([A-G][#♯b♭]?)((?:maj|min|dim|aug|sus|add|alt|[mM\d()#♯b♭+°ø,\s-]|\/9)*)(?:\/([A-G][#♯b♭]?))?$/.exec(name) ?? [];
  if (!root) return name;
  const move = (note) => usualRoot((((readRoot(note).tonic + semitones) % 12) + 12) % 12).name;
  return `${move(root)}${kind}${bass ? `/${move(bass)}` : ''}`;
}

/** What notes make, as a chord from here, or null if it has no name. midis are from any strings, in any order. */
export function nameNotes(midis) {
  const tones = new Set(midis.map((midi) => midi % 12));
  const bass = Math.min(...midis) % 12;
  const found = [...tones].flatMap((tonic) => KINDS.flatMap((kind, i) => {
    const steps = [...tones].map((tone) => (tone - tonic + 12) % 12);
    if (!steps.every((step) => kind.steps.includes(step)) || !kind.needed.every((step) => steps.includes(step))) return [];
    return [{ tonic, kind, rank: (tonic === bass ? 0 : 100) + (kind.steps.length - steps.length) * 200 + i }];
  })).sort((a, b) => a.rank - b.rank);
  if (!found.length) return null;
  const [{ tonic, kind }] = found;
  const root = usualRoot(tonic);
  const chord = chordOf(root, kind);
  return tonic === bass ? chord : chordOf(root, kind, { name: chord.notes.get((bass - tonic + 12) % 12), tonic: bass });
}
