import { WakeUpSleep } from '../native/sleepNative.js';

/** The phone makes these sounds itself, see NoiseMaker.kt. */
export const SLEEP_SOUNDS = ['rain', 'ocean', 'wind', 'white', 'deep', 'tones'];
/** Minutes. Zero plays until the user stops it. */
export const SLEEP_TIMERS = [0, 15, 30, 45, 60, 90, 120];

/** A second call changes the sound that plays now. */
export const playSleepSound = (name, volume, minutes) => WakeUpSleep.playSound({ name, volume, minutes });
export const stopSleepSound = () => WakeUpSleep.stopSound();

/** The rest of the running timer, so a new volume does not start it again. */
export const minutesLeft = (endsAt, now) => (endsAt === null ? 0 : Math.max(1, Math.ceil((endsAt - now) / 60_000)));
