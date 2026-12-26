// Works out which notes are heard at each step of a tab.

const NEAR = 1e-6;

/**
 * The notes that are heard as a step begins: those of before that are not over yet, and its own. Each is
 * { string, midi, part, left }: part is whether it is of the melody or of a strum, which has strings of its own, and
 * left how much longer it lasts, in quarter notes.
 */
export function ringing(before, steps, index) {
  const passed = index > 0 ? steps[index - 1].beats : Infinity; // From the beginning there is nothing from before
  const begun = steps[index].notes.filter(({ mute }) => !mute).map(({ string, midi, length }) => {
    const strummed = typeof string !== 'number';
    return { string: strummed ? Number(string.split(' ')[1]) : string, midi, part: strummed ? 'strum' : 'melody', left: length };
  });
  const isNew = (note) => begun.some(({ string, part }) => string === note.string && part === note.part);
  const still = before.map((note) => ({ ...note, left: note.left - passed })).filter((note) => note.left > NEAR && !isNew(note));
  return [...still, ...begun];
}
