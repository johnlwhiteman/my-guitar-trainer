// The metronome's sounds. Every sound has clicks for accented beats, other
// beats, and parts of a beat, each a list of variants taken in turn, beat by beat.
// A variant is
//   level   how loud, from 0 to 1
// and either a recording,
//   file    in the samples folder
//   speed   how fast to play it; faster is also higher
// or a sound to generate. A struck object amounts to a few fading tones, with
// noise for the contact itself:
//   lead    seconds of it that come before the beat
//   hits    one or more of
//     at      seconds from the start
//     gain    loudness beside the other hits
//     tones   [Hz, loudness, seconds to fade by 60 dB]
//     noise   [loudness, seconds to fade by 60 dB]
//     bend    how much higher the tones start, settling within milliseconds

// A shishi-odoshi, the bamboo pipe of a Japanese garden: "ka-kon". The pipe
// taps the stone, then lands, and its hollow length rings.
const bamboo = (hz, level) => ({
  level,
  lead: 0.055,
  hits: [
    { at: 0, gain: 0.3, tones: [[hz * 1.9, 1, 0.035], [hz * 4.6, 0.4, 0.015]], noise: [0.5, 0.01] },
    {
      at: 0.055,
      gain: 1,
      tones: [[hz, 1, 0.42], [hz * 2.02, 0.16, 0.2], [hz * 2.83, 0.34, 0.1], [hz * 5.35, 0.16, 0.035]],
      noise: [0.35, 0.012],
      bend: 0.07,
    },
  ],
});

// Gamelan instruments. The numbers follow how such bronze behaves in general: a
// short, loud "thwock" of tones just either side of the note, which dies within a
// third of a second and leaves the note itself ringing, pure, for much longer.
// A kettle; its next overtones are about 1.5 and 3 times as high.
const kettle = (hz, level) => ({
  level,
  hits: [{
    at: 0,
    gain: 1,
    tones: [
      [0.86, 0.8, 0.045], [0.93, 0.08, 0.3], [0.97, 0.08, 0.45], [0.992, 0.45, 0.12], [1, 0.27, 2.6],
      [1.013, 0.3, 0.3], [1.045, 0.12, 0.35], [1.36, 0.1, 0.05], [1.5, 0.018, 2.2], [1.58, 0.13, 0.15],
      [2.45, 0.06, 0.25], [3.04, 0.035, 0.8],
    ].map(([ratio, loudness, fade]) => [hz * ratio, loudness, fade]),
    noise: [0.05, 0.012],
  }],
});

// A hanging gong. It blooms for a second in a crowd of low tones, and then a few
// that lie close together go on, swelling and sinking against each other.
const gong = (hz, level) => ({
  level,
  hits: [{
    at: 0,
    gain: 1,
    tones: [
      [0.55, 0.14, 0.9], [0.62, 0.24, 0.7], [0.7, 0.24, 1], [0.76, 0.1, 1.1], [0.82, 0.4, 0.9], [0.88, 0.14, 0.8],
      [0.94, 0.17, 1.1], [0.952, 0.26, 5], [1, 0.26, 5], [1.05, 0.13, 0.9], [1.155, 0.14, 5], [1.46, 0.04, 3.5],
      [1.92, 0.04, 1.6], [2.3, 0.07, 4], [2.71, 0.04, 1.4], [3.2, 0.03, 1], [4.1, 0.02, 0.5],
    ].map(([ratio, loudness, fade]) => [hz * ratio, loudness, fade]),
    noise: [0.04, 0.03],
  }],
});

const beep = (hz, fade, level) => ({ level, hits: [{ at: 0, gain: 1, tones: [[hz, 1, fade], [hz * 2, 0.2, fade * 0.6]] }] });

export const SOUNDS = {
  // The swing back sounds a little lower than the swing out
  metronome: {
    accent: [{ file: 'metronome/tick.flac', speed: 1.12, level: 1 }, { file: 'metronome/tick.flac', speed: 1.07, level: 1 }],
    normal: [{ file: 'metronome/tick.flac', speed: 1, level: 0.6 }, { file: 'metronome/tick.flac', speed: 0.95, level: 0.6 }],
    part: [{ file: 'metronome/tick.flac', speed: 1.3, level: 0.18 }],
  },
  clockwork: {
    accent: [{ file: 'click/click.flac', speed: 1.12, level: 1 }],
    normal: [{ file: 'click/click.flac', speed: 1, level: 0.6 }],
    part: [{ file: 'click/click.flac', speed: 1.3, level: 0.18 }],
  },
  bamboo: {
    accent: [bamboo(610, 1)],
    normal: [bamboo(500, 0.7)],
    part: [{ level: 0.24, hits: [{ at: 0, gain: 1, tones: [[1150, 1, 0.05], [2900, 0.4, 0.02]], noise: [0.3, 0.008] }] }],
  },
  beep: { accent: [beep(1760, 0.12, 0.75)], normal: [beep(880, 0.1, 0.55)], part: [beep(880, 0.045, 0.25)] },
  gamelan: {
    accent: [gong(118, 0.85)],
    // Five kettles, tuned to a slendro scale
    normal: [523, 599, 688, 790, 907].map((hz) => kettle(hz, 0.5)),
    part: [kettle(1046, 0.16)],
  },
  foot: {
    accent: [1, 2, 3].map((take) => ({ file: `body/slap${take}.flac`, level: 0.9 })),
    normal: [1, 2, 3].map((take) => ({ file: `body/tap${take}.flac`, level: 0.9 })),
    part: [2, 3, 1].map((take) => ({ file: `body/tap${take}.flac`, level: 0.3 })),
  },
  drums: {
    accent: [{ file: 'drums/kick.flac', level: 1 }],
    normal: [{ file: 'drums/snare.flac', level: 0.75 }],
    part: [{ file: 'drums/ride.flac', level: 0.4 }, { file: 'drums/ride2.flac', level: 0.4 }],
  },
};

/** Makes a sound's clicks, each as { buffer, lead, speed, level }. */
export async function makeClicks(context, name) {
  const made = await Promise.all(Object.entries(SOUNDS[name]).map(async ([kind, variants]) => [
    kind,
    await Promise.all(variants.map((click) => (click.file ? recorded(context, click) : generated(context, click)))),
  ]));
  return Object.fromEntries(made);
}

async function recorded(context, { file, speed = 1, level }) {
  const response = await fetch(new URL(`samples/${file}`, import.meta.url));
  return { buffer: await context.decodeAudioData(await response.arrayBuffer()), lead: 0, speed, level };
}

function generated(context, click) {
  const samples = renderClick(click, context.sampleRate);
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  return { buffer, lead: click.lead ?? 0, speed: 1, level: 1 };
}

export function renderClick({ level, hits }, rate) {
  const longest = ({ at, tones, noise }) => at + Math.max(...tones.map((t) => t[2]), noise?.[1] ?? 0);
  const samples = new Float32Array(Math.ceil(Math.max(...hits.map(longest)) * rate));
  const fade = (t, over) => 10 ** ((-3 * t) / over);
  const BEND_SECONDS = 0.012;

  for (const { at, gain, tones, noise: [noise, noiseFade] = [0, 1], bend = 0 } of hits) {
    const start = Math.round(at * rate);
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / rate;
      // Time runs slightly fast at first, which is what raises the pitch
      const bent = t + bend * BEND_SECONDS * (1 - Math.exp(-t / BEND_SECONDS));
      let sum = noise * (Math.random() * 2 - 1) * fade(t, noiseFade);
      for (const [hz, loudness, over] of tones) {
        if (t < over) sum += loudness * Math.sin(2 * Math.PI * hz * bent) * fade(t, over);
      }
      samples[i] += gain * sum * Math.min(1, t / 0.0003); // A touch of rise, against a pop
    }
  }
  const peak = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  return samples.map((s) => (s * level) / peak);
}
