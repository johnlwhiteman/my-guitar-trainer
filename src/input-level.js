// How loud whatever input is in use comes in, wherever that is.

let level = 1;
const gains = new Set();

/** The sound of an input's stream in an audio context, as loud as it is set to be, for as long as that is open. */
export function hearStream(context, stream) {
  for (const gain of gains) if (gain.context.state === 'closed') gains.delete(gain);
  const gain = new GainNode(context, { gain: level });
  context.createMediaStreamSource(stream).connect(gain);
  gains.add(gain);
  return gain;
}

/** percent is 100 for as it is. */
export function setInputLevel(percent) {
  level = loudnessOf(percent);
  for (const gain of gains) if (gain.context.state !== 'closed') gain.gain.value = level;
}

/** What to multiply a sound by for a level, so that each step sounds about as large as the next. */
export const loudnessOf = (percent) => (percent / 100) ** 2;
