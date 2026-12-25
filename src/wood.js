// Draws wood grain for the fretboard skins. Everything is generated, so there
// are no image files.

// dark and light are the ends of the colour range, as [red, green, blue].
// streaks: strength of the broad bands. pores: strength of the small dark
// flecks. fibres: strength of the fine lines.
const WOODS = {
  rosewood: { dark: [44, 25, 18], light: [118, 72, 47], streaks: 1, pores: 0.55, fibres: 0.22, seed: 11 },
  ebony: { dark: [17, 15, 15], light: [52, 45, 41], streaks: 0.7, pores: 0.35, fibres: 0.25, seed: 23 },
  walnut: { dark: [62, 42, 30], light: [146, 108, 78], streaks: 0.85, pores: 0.4, fibres: 0.2, seed: 71 },
  'pau-ferro': { dark: [92, 56, 38], light: [186, 132, 92], streaks: 1.1, pores: 0.45, fibres: 0.2, seed: 83 },
  'roasted-maple': { dark: [136, 86, 46], light: [196, 142, 88], streaks: 0.65, pores: 0.12, fibres: 0.16, seed: 41 },
  // Not a wood, but white lacquer with the grain just showing through
  plain: { dark: [206, 206, 206], light: [252, 252, 252], streaks: 0.45, pores: 0.12, fibres: 0.12, seed: 53 },
  maple: { dark: [205, 158, 98], light: [243, 212, 160], streaks: 0.6, pores: 0.1, fibres: 0.16, seed: 37 },
};

function seededRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Smooth random values from 0 to 1 across a plane. */
function makeNoise(seed) {
  const random = seededRandom(seed);
  const values = Float32Array.from({ length: 65536 }, random);
  const at = (x, y) => values[((y & 255) << 8) | (x & 255)];
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = ease(x - x0);
    const fy = ease(y - y0);
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

/** Fills the canvas with the named wood, grain running left to right. */
export function drawWood(canvas, name) {
  const wood = WOODS[name];
  const noise = makeNoise(wood.seed);
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    // The board is slightly rounded, so its long edges catch less light
    const across = (y / height) * 2 - 1;
    const light = 1.04 - 0.2 * across ** 4;
    for (let x = 0; x < width; x++) {
      const bend = y + noise(x * 0.0035, y * 0.012) * 46; // Grain is never quite straight
      const bands =
        0.6 * noise(x * 0.0016, bend * 0.045) + 0.4 * noise(x * 0.004 + 50, bend * 0.16);
      const fibre = noise(x * 0.012, bend * 0.75 + 90) - 0.5;
      const fleck = noise(x * 0.045 + 7, bend * 0.62 + 31) * noise(x * 0.009, bend * 0.2 + 140);

      let tone = 0.5 + (bands - 0.5) * 1.9 * wood.streaks + fibre * wood.fibres * 2;
      if (fleck > 0.42) tone -= wood.pores * Math.min(1, (fleck - 0.42) * 7);
      tone = Math.max(0, Math.min(1, tone));

      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        image.data[i + c] = (wood.dark[c] + (wood.light[c] - wood.dark[c]) * tone) * light;
      }
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}
