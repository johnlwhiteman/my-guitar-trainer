// Finding and opening audio devices, and matching them with the saved settings.

import { letMute } from './mute.js';

/** kind is 'audioinput' or 'audiooutput'. */
export async function listDevices(kind) {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    // Windows lists its defaults a second time under these two ids
    .filter((d) => d.kind === kind && d.deviceId && !['default', 'communications'].includes(d.deviceId))
    .map((d) => ({ id: d.deviceId, label: d.label || 'Unnamed device' }));
}

/**
 * Works out which device to use for a saved choice.
 * id is '' for the system default. missing is true when the saved device
 * is not connected, in which case the default is used instead.
 */
export async function resolveDevice(kind, saved) {
  if (!saved) return { id: '', label: 'System default', missing: false };
  const devices = await listDevices(kind);
  const match =
    devices.find((d) => d.id === saved.id) ?? devices.find((d) => d.label === saved.label);
  if (match) return { ...match, missing: false };
  return { id: '', label: `System default (${saved.label} is not connected)`, missing: true };
}

/** Starts recording from a saved choice of input. */
export async function openInput(saved) {
  const device = await resolveDevice('audioinput', saved);
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(device.id && { deviceId: { exact: device.id } }),
      // Voice-call processing distorts the sound of an instrument
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  letMute(stream);
  return { device, stream };
}

/** Explains in plain words why openInput failed. */
export function inputProblem(error) {
  switch (error.name) {
    case 'NotFoundError':
      return 'No input device found. Connect a microphone or audio interface.';
    case 'NotAllowedError':
      return 'Microphone access is blocked. In Windows Settings, under Privacy & security, Microphone, turn on access for desktop apps.';
    case 'NotReadableError':
      return 'The input device could not be opened. Another program may be using it. Close that program or choose another input in Settings.';
    default:
      return `The input device could not be opened: ${error.message}`;
  }
}
