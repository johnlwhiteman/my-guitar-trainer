// The echo of a small wooden room, so plucks do not sound cut out of a studio.
// Left and right differ, which is what gives a sense of space.

const SECONDS = 0.7;
const FIRST_ECHO = 0.006; // Seconds before the nearest wall answers
const WALLS = [0.007, 0.011, 0.0165, 0.023, 0.031, 0.042]; // Distinct early echoes

/** Returns an impulse response for a ConvolverNode. */
export function makeRoom(context) {
  const rate = context.sampleRate;
  const length = Math.round(SECONDS * rate);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const out = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = Math.round(FIRST_ECHO * rate); i < length; i++) {
      const t = i / rate;
      // Air and wood soak up treble first, so the echo grows duller
      const dull = Math.min(0.92, 0.45 + t * 1.6);
      smooth = dull * smooth + (1 - dull) * (Math.random() * 2 - 1);
      out[i] = smooth * 0.16 * 10 ** ((-60 / 20) * (t / SECONDS));
    }
    WALLS.forEach((time, i) => {
      const at = Math.round((time + channel * 0.0013 * (i % 2 ? 1 : -1)) * rate);
      out[at] += (i % 3 === 1 ? -0.5 : 0.5) / (i + 1);
    });
  }
  return buffer;
}
