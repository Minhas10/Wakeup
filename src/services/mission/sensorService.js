import { WakeUpSensor } from '../native/sensorNative.js';

/** Counts shakes from zero and calls onCount with the new number. Returns a function that ends it. */
export function watchShakes(strength, onCount, onProblem) {
  const listener = WakeUpSensor.addListener('shake', ({ count }) => onCount(count));
  WakeUpSensor.startShakeDetection({ strength }).catch(onProblem);
  return () => {
    listener.then((handle) => handle.remove());
    WakeUpSensor.stopShakeDetection().catch(() => {});
  };
}

/** Counts steps from zero. onStep gets { count, walkedMillis }. Returns a function that ends it. */
export function watchSteps(onStep, onProblem) {
  const listener = WakeUpSensor.addListener('step', onStep);
  WakeUpSensor.startStepCounting().catch(onProblem);
  return () => {
    listener.then((handle) => handle.remove());
    WakeUpSensor.stopStepCounting().catch(() => {});
  };
}

/** { sensor: has a step sensor, motion: can feel movement, allowed: may use the step sensor } */
export const checkSteps = () => WakeUpSensor.checkSteps();
/** Android shows its question. Never call this while an alarm rings. */
export const askForSteps = () => WakeUpSensor.askForSteps();
