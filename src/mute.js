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
    button.querySelector('span').textContent = muted ? 'Unmute Microphone' : 'Mute Microphone';
    button.setAttribute('aria-pressed', String(muted));
  }
}

export function setUpMute() {
  for (const button of document.querySelectorAll('[data-mute]')) {
    button.addEventListener('click', () => {
      muted = !muted;
      streams.forEach(apply);
      show();
    });
  }
  show();
}
