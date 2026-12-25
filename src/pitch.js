// Pitch detection using the McLeod Pitch Method: compare the signal with
// delayed copies of itself and find the delay at which it best repeats.

const MAX_HZ = 2400;
const MIN_LEVEL = 0.0015; // RMS. Quieter than this is treated as silence
const MIN_CLARITY = 0.9; // 1 = perfectly periodic
const PEAK_RATIO = 0.9; // Take the first peak this close to the best one

/**
 * Returns the pitch in Hz, or null when there is no clear note.
 * minHz is the lowest pitch to look for. samples must cover at least two
 * full cycles of it.
 */
export function detectPitch(samples, sampleRate, minHz) {
  const maxLag = Math.ceil(sampleRate / minHz);
  const minLag = Math.floor(sampleRate / MAX_HZ);
  const size = samples.length - maxLag - 1;
  if (size < maxLag) throw new Error('Not enough samples for pitch detection');

  let mean = 0;
  for (const s of samples) mean += s;
  mean /= samples.length;
  const x = Float32Array.from(samples, (s) => s - mean);

  let energy = 0;
  for (let i = 0; i < size; i++) energy += x[i] * x[i];
  if (Math.sqrt(energy / size) < MIN_LEVEL) return null;

  // Normalised similarity (-1 to 1) at each delay
  const similarity = new Float32Array(maxLag + 2);
  let delayed = energy;
  for (let lag = 0; lag < similarity.length; lag++) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += x[i] * x[i + lag];
    similarity[lag] = (2 * sum) / (energy + delayed || 1);
    if (lag + size < x.length) delayed += x[lag + size] ** 2 - x[lag] ** 2;
  }

  // Find the highest peak in each positive hump after the first dip
  const peaks = [];
  let lag = 1;
  while (lag <= maxLag && similarity[lag] > 0) lag++;
  let best = -1;
  for (; lag <= maxLag; lag++) {
    const s = similarity[lag];
    if (s <= 0) {
      if (best > 0) peaks.push(best);
      best = -1;
    } else if (
      lag >= minLag && s > similarity[lag - 1] && s >= similarity[lag + 1] &&
      (best < 0 || s > similarity[best])
    ) {
      best = lag;
    }
  }
  if (best > 0) peaks.push(best);
  if (!peaks.length) return null;

  const highest = Math.max(...peaks.map((p) => similarity[p]));
  if (highest < MIN_CLARITY) return null;
  const peak = peaks.find((p) => similarity[p] >= highest * PEAK_RATIO);

  // Fit a parabola through the peak for a delay finer than one sample
  const [a, b, c] = [similarity[peak - 1], similarity[peak], similarity[peak + 1]];
  const curve = a - 2 * b + c;
  const offset = curve ? (a - c) / (2 * curve) : 0;
  return sampleRate / (peak + offset);
}
