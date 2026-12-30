import { canRing } from '../alarm/ringService.js';
import { getStorage } from '../database/databaseService.js';
import { WakeUpSleep } from '../native/sleepNative.js';

/** Calls onChange with { session, listening, sound, microphoneAllowed, feelsMovement } now and after every change. */
export async function watchSleep(onChange) {
  if (!canRing()) return;
  await WakeUpSleep.addListener('sleepChanged', onChange);
  onChange(await WakeUpSleep.getSleepState());
}

/** Calls onOpen when the user taps a sleep notification. Returns a function that ends it. */
export function watchOpenSleep(onOpen) {
  if (!canRing()) return () => {};
  const listener = WakeUpSleep.addListener('openSleep', onOpen);
  return () => {
    listener.then((handle) => handle.remove());
  };
}

export const startSleep = (snoring) => WakeUpSleep.startSleep({ snoring });
/** The finished night, or null if it was too short to keep. */
export const stopSleep = async () => (await WakeUpSleep.stopSleep()).session;
export const askForMicrophone = async () => (await WakeUpSleep.askForMicrophone()).allowed;

export const getBedtime = () => WakeUpSleep.getBedtime();
export const setBedtime = ({ enabled, hour, minute, repeatMask }) => WakeUpSleep.setBedtime({ enabled, hour, minute, repeatMask });

/** Finished nights, newest first. */
export const listNights = async () => (await getStorage()).getSleepSessions();
/** { session, events } */
export const getNight = async (id) => (await getStorage()).getSleepSession(id);
export const deleteNight = async (id) => (await getStorage()).deleteSleepSession(id);
