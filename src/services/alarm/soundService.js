import { WakeUpSound } from '../native/soundNative.js';
import { canRing } from './ringService.js';

export async function listSounds() {
  return canRing() ? (await WakeUpSound.getSounds()).sounds : [];
}

/** The new sound, or null if the user went back. */
export const importSound = async () => (await WakeUpSound.importSound()).sound;
export const deleteSound = (id) => WakeUpSound.deleteSound({ id });
export const playPreview = (soundRef, volume) => WakeUpSound.playPreview({ soundRef, volume });
export const stopPreview = async () => {
  if (canRing()) await WakeUpSound.stopPreview();
};

export function soundErrorKey(error) {
  if (error?.code === 'SOUND_TOO_BIG') return 'sound.error.tooBig';
  if (error?.code === 'SOUND_UNUSABLE') return 'sound.error.unusable';
  if (error?.code === 'NO_FILE_PICKER') return 'sound.error.noPicker';
  return 'sound.error.other';
}
