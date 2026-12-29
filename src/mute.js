// Mutes whatever input is in use, wherever that is, until it is unmuted.

let muted = false;
const streams = new Set();

function apply(stream) {
  for (const track of stream.getAudioTracks()) track.enabled = !muted;
}

/** Lets a stream from an input be muted, for as long as it is open. */
export function letMute(stream) {
  for (const other of streams) if (!other.active) streams.delete(other);
  streams.add(stream);
  apply(stream);
}

function show() {
  for (const button of document.querySelectorAll('[data-mute]')) {
    const name = muted ? 'Unmute Microphone' : 'Mute Microphone';
    const text = button.querySelector('span');
    if (text) text.textContent = name;
    else button.title = button.ariaLabel = name;
    button.setAttribute('aria-pressed', String(muted));
  }
}

function set(on) {
  muted = on;
  streams.forEach(apply);
  show();
}

/** For where the input is turned on by itself, and so is meant to be heard. */
export const unmute = () => set(false);

export function setUpMute() {
  for (const button of document.querySelectorAll('[data-mute]')) {
    button.addEventListener('click', () => set(!muted));
  }
  show();
}
