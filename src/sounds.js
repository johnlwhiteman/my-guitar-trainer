// The sounds a note can be played with, in the order they are offered.
//
//   samples   which recordings to use; none for sounds that are generated
//   held      goes on until stopped, rather than dying away
//   repeat    for the others, seconds before the note is played again
//   borrow    use recordings this many semitones lower, sped up
//   scratch   what a muted strum sounds like: from one of SCRATCHES, and how fast, 1 being as recorded

export const SOUNDS = [
  { id: 'none', name: 'None' }, // Only shows the note
  { id: 'string', name: 'String' }, // The rest depends on the instrument
  { id: 'pitch-pipe', name: 'Pitch Pipe', samples: 'reed', held: true },
  { id: 'tuning-fork', name: 'Tuning Fork', repeat: 4 },
  { id: 'tone', name: 'Tone', held: true },
  { id: 'piano', name: 'Piano', samples: 'piano', repeat: 3 },
];

/** The settings for a sound, on an instrument from setUp(). */
export function findSound(id, instrument) {
  const sound = SOUNDS.find((s) => s.id === id) ?? SOUNDS.find((s) => s.id === 'string');
  return sound.id === 'string' ? { ...sound, ...instrument.stringSound } : sound;
}
