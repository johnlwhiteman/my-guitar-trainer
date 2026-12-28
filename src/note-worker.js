// Listens for notes in the background, so that the page never waits for it. It is sent
// { start: { id, low, high, strings } }, then { sound } as it comes in, and { stop } at the
// end. It answers with { id, strums }, everything heard so far, and done once that is all.

import { Findings, confirmed, strums } from './hearing.js';
import { NoteModel, RATE, SAMPLES } from './note-model.js';

const EVERY = 0.4 * RATE; // How much new sound to wait for

let model = null; // A promise
let run = null;

function load() {
  model ??= fetch(new URL('vendor/basic-pitch/weights.bin', import.meta.url))
    .then((response) => response.arrayBuffer())
    .then((data) => new NoteModel(new Float32Array(data)));
  model.catch(() => { model = null; }); // So the next try starts afresh
  return model;
}

onmessage = ({ data: { start, sound, stop } }) => {
  if (start) {
    run = { ...start, findings: new Findings(), sound: new Float32Array(RATE * 60), length: 0, heard: 0, ended: false, busy: false, checked: new Map() };
    load().catch((error) => postMessage({ problem: error.message }));
  }
  if (!run) return;
  if (sound) {
    if (run.length + sound.length > run.sound.length) {
      const longer = new Float32Array(run.sound.length * 2);
      longer.set(run.sound);
      run.sound = longer;
    }
    run.sound.set(sound, run.length);
    run.length += sound.length;
  }
  if (stop) run.ended = true;
  listen(run);
};

async function listen(now) {
  if (now.busy) return;
  now.busy = true;
  const notes = await load().catch(() => null);
  while (notes && now === run && (now.ended || now.length - now.heard >= EVERY)) {
    const { findings, length, ended } = now;
    // There may be more to catch up with than fits in a window
    const from = findings.next(length);
    const known = Math.min(length, from + SAMPLES);
    const last = ended && known === length;
    const window = new Float32Array(SAMPLES);
    window.set(now.sound.subarray(Math.max(0, from), known), Math.max(0, -from));
    findings.add(notes.run(window), from, known, last);
    now.heard = known;
    const sound = now.sound.subarray(0, length);
    postMessage({ id: now.id, strums: strums(confirmed(findings.notes(now.low, now.high), sound, now.checked), now.strings), done: last });
    if (last) {
      run = null;
      break;
    }
    await new Promise((resolve) => { setTimeout(resolve); }); // To take in the sound that has come since
  }
  now.busy = false;
}
