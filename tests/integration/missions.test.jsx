import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import AppProvider from '../../src/app/providers/AppProvider.jsx';
import { routes } from '../../src/app/router.jsx';
import MissionStep from '../../src/features/mission/MissionStep.jsx';
import * as alarms from '../../src/services/alarm/alarmService.js';
import * as phone from '../../src/services/alarm/ringService.js';
import * as camera from '../../src/services/mission/cameraService.js';
import * as sensor from '../../src/services/mission/sensorService.js';
import { SENTENCES } from '../../src/services/mission/typing.js';
import { useAlarmStore } from '../../src/store/alarmStore.js';
import { usePhoneStore } from '../../src/store/phoneStore.js';
import { useRingStore } from '../../src/store/ringStore.js';
import { useSettingsStore } from '../../src/store/settingsStore.js';

// The Android side is replaced. It has its own Kotlin and emulator tests.
vi.mock('../../src/services/alarm/ringService.js');
vi.mock('../../src/services/mission/cameraService.js');
vi.mock('../../src/services/mission/sensorService.js');
vi.mock('../../src/services/alarm/soundService.js', async (original) => ({
  soundErrorKey: (await original()).soundErrorKey, listSounds: vi.fn(async () => []), stopPreview: vi.fn(async () => {}),
}));

const math = { missionType: 'math', config: { difficulty: 'easy', operations: ['add'], questions: 1, retries: 0 } };
const shake = { missionType: 'shake', config: { target: 5, strength: 'normal' } };
const photo = { missionType: 'photo', config: { photoId: 3, strictness: 'normal' } };
const barcode = { missionType: 'barcode', config: { value: '4006381333931', hint: 'Toothpaste' } };
const step = { missionType: 'step', config: { target: 5 } };
const walking = { missionType: 'walking', config: { seconds: 15 } };
const squat = { missionType: 'squat', config: { target: 2, camera: 'front' } };
const hunt = { missionType: 'aiItemHunt', config: { items: ['cup'], count: 1 } };
const none = { ringing: null, snoozed: [] };
const session = (missions, more) => ({
  id: 7, label: 'Work', scheduledAt: Date.now(), ringAt: Date.now(), snoozesLeft: 2, snoozeMinutes: 5, test: false,
  stoppable: missions.every(({ done }) => done), snoozable: missions.length === 0 || missions.some(({ done }) => done), missions, ...more,
});
let report;
let onCode;
let onShake;
let onStep;
let onSquat;

beforeEach(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  for (const { id } of await alarms.listAlarms()) await alarms.deleteAlarm(id);
  for (const store of [useAlarmStore, useSettingsStore]) store.setState(store.getInitialState(), true);
  usePhoneStore.setState({ check: null });
  useRingStore.setState({ ringing: null, snoozed: [], failed: false, early: null });
  phone.canRing.mockReturnValue(true);
  phone.checkPhone.mockResolvedValue({ exactAlarm: true, notifications: true, fullScreen: true, volume: true, battery: true });
  phone.askForNotifications.mockResolvedValue({});
  phone.startMission.mockReset().mockResolvedValue(none);
  phone.completeMission.mockReset();
  phone.emergencyStop.mockReset().mockResolvedValue(none);
  phone.watchActiveAlarm.mockImplementation(async (onChange) => {
    report = onChange;
  });
  camera.startCamera.mockReset().mockResolvedValue({});
  for (const name of ['moveCamera', 'stopCamera']) camera[name].mockReset().mockResolvedValue({});
  camera.setTorch.mockResolvedValue({ works: true });
  camera.readPhoto.mockReset().mockResolvedValue('data:image/jpeg;base64,x');
  camera.watchCodes.mockImplementation((listener) => {
    onCode = (value) => act(async () => listener(value));
    return () => {};
  });
  sensor.watchShakes.mockReset().mockImplementation((_strength, onCount) => {
    onShake = (count) => act(async () => onCount(count));
    return () => {};
  });
  sensor.watchSteps.mockReset().mockImplementation((listener) => {
    onStep = (count, walkedMillis = 0) => act(async () => listener({ count, walkedMillis }));
    return () => {};
  });
  sensor.checkSteps.mockReset().mockResolvedValue({ sensor: true, motion: true, allowed: true });
  sensor.askForSteps.mockReset();
  camera.watchSquats.mockReset().mockImplementation((listener) => {
    onSquat = (state, count) => act(async () => listener({ state, count }));
    return () => {};
  });
  camera.findItems.mockReset();
  await useSettingsStore.getState().finishOnboarding();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: ['/', path], initialIndex: 1 });
  render(<AppProvider><RouterProvider router={router} /></AppProvider>);
  return { router, user: userEvent.setup() };
}
const ring = (state) => act(async () => report(state));

/** Reads the sum on the screen and types an answer. */
async function answerMath(user, wrongBy = 0) {
  const [, a, sign, b] = screen.getByText(/^\d+ [+−×÷] \d+ =$/).textContent.match(/^(\d+) (.) (\d+) =$/);
  const answer = { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[sign] + wrongBy;
  for (const digit of String(answer)) await user.click(screen.getByRole('button', { name: digit }));
  await user.click(screen.getByRole('button', { name: 'Check' }));
}

function run(mission) {
  const onDone = vi.fn();
  render(<MissionStep mission={mission} onDone={onDone} />);
  return { onDone, user: userEvent.setup() };
}

test('math: wrong answers do not count, right ones do', async () => {
  const { onDone, user } = run({ missionType: 'math', config: { ...math.config, questions: 2, operations: ['add', 'subtract', 'multiply', 'divide'] } });
  expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
  // With two backgrounds the pale one wins, and the mark cannot be seen.
  expect(screen.getByRole('button', { name: 'Check' })).toHaveClass('brand-fill');
  expect(screen.getByRole('button', { name: 'Check' })).not.toHaveClass('bg-surface');
  await answerMath(user, 1);
  expect(screen.getByText(/^Not right/)).toBeVisible();
  await answerMath(user);
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  expect(onDone).not.toHaveBeenCalled();
  await answerMath(user);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 3, score: 67, replaced: false });
});

test('math: too many mistakes start again', async () => {
  const { onDone, user } = run({ missionType: 'math', config: { ...math.config, questions: 2, retries: 2 } });
  await answerMath(user);
  await answerMath(user, 1);
  await answerMath(user, 1);
  expect(screen.getByText(/Start again from the first question/)).toBeVisible();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  expect(onDone).not.toHaveBeenCalled();
});

test('memory: the row is hidden before the answer, and a mistake gives a new row', async () => {
  const { onDone, user } = run({ missionType: 'memory', config: { kind: 'numbers', length: 3, rounds: 2 } });
  const repeat = async (change = (digits) => digits) => {
    await user.click(screen.getByRole('button', { name: 'Show me' }));
    const digits = [...screen.getByTestId('sequence').textContent];
    expect(screen.queryByRole('button', { name: digits[0] })).not.toBeInTheDocument();
    await screen.findByText('Now repeat it', undefined, { timeout: 5000 });
    expect(screen.getByTestId('sequence')).toHaveTextContent('');
    for (const digit of change(digits)) await user.click(screen.getByRole('button', { name: digit }));
    return digits.length;
  };
  expect(await repeat((digits) => digits.toReversed().map((digit, index) => (index === 0 ? String((+digits[0] + 1) % 10) : digit)))).toBe(3);
  expect(screen.getByText('Not right. Here is a new one.')).toBeVisible();
  expect(await repeat()).toBe(3);
  expect(await repeat()).toBe(4);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 3, score: 67, replaced: false });
}, 20_000);

test('memory: a pattern lights up square by square', async () => {
  const { onDone, user } = run({ missionType: 'memory', config: { kind: 'pattern', length: 3, rounds: 1 } });
  await user.click(screen.getByRole('button', { name: 'Show me' }));
  const seen = [];
  const colours = new Set();
  const watch = setInterval(() => {
    const lit = document.querySelector('[data-lit]')?.getAttribute('aria-label') ?? null;
    if (lit !== seen.at(-1)) seen.push(lit);
    if (lit) colours.add(document.querySelector('[data-lit]').className.match(/bg-\S+/g).join(' '));
  }, 20);
  await screen.findByText('Now repeat it', undefined, { timeout: 5000 });
  clearInterval(watch);
  const squares = seen.filter(Boolean);
  expect(squares).toHaveLength(3);
  expect([...colours]).toEqual(['bg-primary']);
  for (const name of squares) await user.click(screen.getByRole('button', { name }));
  expect(onDone).toHaveBeenCalledOnce();
}, 10_000);

test('typing: a mistake is shown, pasting is not possible', async () => {
  const { onDone, user } = run({ missionType: 'typing', config: { language: 'en', length: 'short', sentences: 1, caseSensitive: true } });
  const sentence = SENTENCES.en.short.find((one) => document.body.textContent.includes(one));
  const field = screen.getByLabelText('Type the sentence here');
  await user.click(field);
  await user.paste(sentence);
  expect(field).toHaveValue('');
  await user.type(field, sentence.toLowerCase());
  await user.click(screen.getByRole('button', { name: 'Check' }));
  expect(screen.getByText(/Look at the red word/)).toBeVisible();
  expect(document.querySelector('mark')).toHaveTextContent(sentence.split(' ')[0]);
  await user.clear(field);
  await user.type(field, sentence);
  await user.click(screen.getByRole('button', { name: 'Check' }));
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 2, score: 50, replaced: false });
});

test('shake: counts down and ends once', async () => {
  const { onDone } = run(shake);
  expect(sensor.watchShakes).toHaveBeenCalledWith('normal', expect.any(Function), expect.any(Function));
  await onShake(4);
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
  expect(onDone).not.toHaveBeenCalled();
  await onShake(5);
  await onShake(6);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 1, score: 100, replaced: false });
});

test('barcode: only the saved code counts', async () => {
  const { onDone } = run(barcode);
  expect(screen.getByText('Scan the code: Toothpaste')).toBeVisible();
  expect(camera.startCamera).toHaveBeenCalledWith(expect.any(HTMLElement), { mode: 'barcode', front: false, ask: false });
  await onCode('another');
  expect(screen.getByText(/This is another code/)).toBeVisible();
  expect(onDone).not.toHaveBeenCalled();
  await onCode('4006381333931');
  await onCode('4006381333931');
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 2, score: 50, replaced: false });
});

test('photo: an unrelated photo is not accepted', async () => {
  const { onDone, user } = run(photo);
  expect(await screen.findByAltText('Your saved photo')).toBeVisible();
  const take = await screen.findByRole('button', { name: 'Take photo' });
  await waitFor(() => expect(take).toBeEnabled());
  camera.comparePhoto.mockResolvedValueOnce(0.2);
  await user.click(take);
  expect(camera.comparePhoto).toHaveBeenCalledWith(3);
  expect(await screen.findByText(/does not look the same/)).toBeVisible();
  expect(onDone).not.toHaveBeenCalled();
  camera.comparePhoto.mockResolvedValueOnce(0.95);
  await user.click(screen.getByRole('button', { name: 'Take photo' }));
  await waitFor(() => expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 2, score: 50, replaced: false }));
});

test.each([
  ['no camera permission', barcode, () => camera.startCamera.mockRejectedValue({ code: 'CAMERA_DENIED' }), 'The camera is not allowed.'],
  ['a deleted photo', photo, () => camera.readPhoto.mockRejectedValue({ code: 'PHOTO_GONE' }), 'The saved photo is gone.'],
  ['no sensor', shake, () => sensor.watchShakes.mockImplementation((_s, _c, onProblem) => {
    Promise.resolve().then(() => onProblem({ code: 'NO_SENSOR' }));
    return () => {};
  }), 'This phone cannot feel shaking.'],
  ['no way to feel steps', step, () => sensor.watchSteps.mockImplementation((_s, onProblem) => {
    Promise.resolve().then(() => onProblem({ code: 'NO_STEPS' }));
    return () => {};
  }), 'This phone cannot feel steps.'],
  ['no camera for squats', squat, () => camera.startCamera.mockRejectedValue({ code: 'CAMERA_MISSING' }), 'This phone has no camera.'],
  ['a browser', shake, () => phone.canRing.mockReturnValue(false), 'This mission works only in the Android app.'],
  ['damaged settings', { missionType: 'math', config: {} }, () => {}, 'This mission does not work now.'],
  ['an unknown type', { missionType: 'dance', config: {} }, () => {}, 'This mission does not work now.'],
])('%s: says why and gives math instead', async (_name, mission, prepare, text) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  prepare();
  const { onDone, user } = run(mission);
  expect(await screen.findByText(new RegExp(text))).toBeVisible();
  for (let i = 0; i < 3; i += 1) await answerMath(user);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 3, score: 100, replaced: true });
});

test('steps: counts down, also when steps arrive in packs, and ends once', async () => {
  const { onDone } = run(step);
  await onStep(4);
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
  expect(onDone).not.toHaveBeenCalled();
  await onStep(7);
  await onStep(8);
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 1, score: 100, replaced: false });
});

test('walking: only the time of real walking counts, not the steps', async () => {
  const { onDone } = run(walking);
  await onStep(500, 14_900);
  expect(screen.getByText('0:01')).toBeVisible();
  expect(onDone).not.toHaveBeenCalled();
  await onStep(501, 15_100);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 1, score: 100, replaced: false });
});

test('squat: says what to do and ends after the last one', async () => {
  const { onDone } = run(squat);
  expect(camera.startCamera).toHaveBeenCalledWith(expect.any(HTMLElement), { mode: 'squat', front: true, ask: false });
  expect(screen.getByText(/Step back/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Light' })).not.toBeInTheDocument();
  await onSquat('standing', 0);
  expect(screen.getByText('Good. Now go down.')).toBeVisible();
  await onSquat('down', 0);
  expect(screen.getByText('Now stand up.')).toBeVisible();
  await onSquat('standing', 1);
  expect(onDone).not.toHaveBeenCalled();
  await onSquat('standing', 2);
  await onSquat('standing', 3);
  expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 1, score: 100, replaced: false });
});

test('item hunt: only the right thing counts, and an unsure answer does not', async () => {
  const { onDone, user } = run(hunt);
  expect(screen.getByText('Find: Cup')).toBeVisible();
  const look = async (found) => {
    camera.findItems.mockResolvedValueOnce(found);
    await user.click(await screen.findByRole('button', { name: 'Take photo' }));
  };
  await waitFor(() => expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled());
  await look([{ name: 'chair', score: 0.9 }, { name: 'cup', score: 0.1 }]);
  expect(await screen.findByText('I see: Chair. This is not the right thing.')).toBeVisible();
  await look([{ name: 'spoon', score: 0.9 }]);
  expect(await screen.findByText(/I cannot see it/)).toBeVisible();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  camera.findItems.mockRejectedValueOnce(new Error('closed'));
  await user.click(screen.getByRole('button', { name: 'Take photo' }));
  expect(await screen.findByText(/The photo did not work/)).toBeVisible();
  expect(onDone).not.toHaveBeenCalled();
  await look([{ name: 'cup', score: 0.95 }]);
  await waitFor(() => expect(onDone).toHaveBeenCalledExactlyOnceWith({ attempts: 3, score: 33, replaced: false }));
});

test('item hunt: several things are found one after another', async () => {
  const { onDone, user } = run({ missionType: 'aiItemHunt', config: { items: ['cup', 'chair', 'book'], count: 2 } });
  const names = [];
  for (let i = 0; i < 2; i += 1) {
    const name = screen.getByText(/^Find: /).textContent.replace('Find: ', '').toLowerCase();
    names.push(name);
    expect(onDone).not.toHaveBeenCalled();
    camera.findItems.mockResolvedValueOnce([{ name, score: 0.95 }]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Take photo' }));
    await waitFor(() => expect(camera.findItems).toHaveBeenCalledTimes(i + 1));
  }
  expect(new Set(names).size).toBe(2);
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
});

test('math is not offered while the user makes progress, only a minute after the last step', async () => {
  vi.useFakeTimers();
  render(<MissionStep mission={{ missionType: 'step', config: { target: 100 } }} onDone={vi.fn()} />);
  await act(async () => vi.advanceTimersByTime(50_000));
  await onStep(20);
  await act(async () => vi.advanceTimersByTime(50_000));
  expect(screen.queryByRole('button', { name: /Do math instead/ })).not.toBeInTheDocument();
  await act(async () => vi.advanceTimersByTime(10_000));
  expect(screen.getByRole('button', { name: /Do math instead/ })).toBeVisible();
  await onStep(21);
  expect(screen.queryByRole('button', { name: /Do math instead/ })).not.toBeInTheDocument();
});

test('after a minute a camera mission can be changed for math', async () => {
  vi.useFakeTimers();
  render(<MissionStep mission={barcode} onDone={vi.fn()} />);
  await act(async () => vi.advanceTimersByTime(59_000));
  expect(screen.queryByRole('button', { name: /Do math instead/ })).not.toBeInTheDocument();
  await act(async () => vi.advanceTimersByTime(1_000));
  await act(async () => screen.getByRole('button', { name: /Do math instead/ }).click());
  expect(screen.getByText(/^\d+ [+−×÷] \d+ =$/)).toBeVisible();
  expect(camera.stopCamera).toHaveBeenCalled();
});

test('the last mission stops the alarm, and there is no Stop button', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  const [first, second] = [{ ...math, id: 11, done: false }, { ...shake, id: 12, done: false }];
  await ring({ ringing: session([first, second]), snoozed: [] });
  expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument();
  const begin = screen.getByRole('button', { name: 'Do missions to stop: 2' });
  await waitFor(() => expect(begin).toBeEnabled());
  await user.click(begin);
  expect(screen.getByText('Mission 1 of 2')).toBeVisible();
  expect(phone.startMission).toHaveBeenCalledWith(7, 11);

  // The phone reports an error first. The solved mission is not lost.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  phone.completeMission.mockRejectedValueOnce(new Error('x'));
  await answerMath(user);
  expect(await screen.findByText(/That did not work/)).toBeVisible();
  phone.completeMission.mockResolvedValueOnce({ ringing: session([{ ...first, done: true }, second]), snoozed: [] });
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(phone.completeMission).toHaveBeenLastCalledWith(7, 11, { attempts: 1, score: 100, replaced: false, snooze: false });

  expect(await screen.findByText('Mission 2 of 2')).toBeVisible();
  expect(phone.startMission).toHaveBeenLastCalledWith(7, 12);
  phone.completeMission.mockResolvedValueOnce(none);
  await onShake(5);
  expect(phone.completeMission).toHaveBeenLastCalledWith(7, 12, { attempts: 1, score: 100, replaced: false, snooze: false });
  expect(await screen.findByText('No alarms yet')).toBeVisible();
});

test('back from a mission shows the alarm with its snooze button again', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: session([{ ...math, id: 11, done: false }]), snoozed: [] });
  const begin = screen.getByRole('button', { name: 'Do missions to stop: 1' });
  await waitFor(() => expect(begin).toBeEnabled());
  await user.click(begin);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: /^Snooze for 5 min/ })).toBeVisible();
});

test('snooze needs only the first mission, every time again', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  const missions = [{ ...math, id: 11, done: false }, { ...shake, id: 12, done: false }];
  const tapSnooze = async () => {
    const button = screen.getByRole('button', { name: /^Snooze for 5 min/ });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
  };
  phone.snoozeAlarm.mockReset();
  for (const time of [1, 2]) {
    await ring({ ringing: session(missions), snoozed: [] });
    expect(screen.getByText('Do 1 mission first. Left: 2')).toBeVisible();
    await tapSnooze();
    expect(screen.getByText('Mission 1 of 1')).toBeVisible();
    expect(screen.getByText('After this the alarm snoozes for 5 min.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await tapSnooze();
    phone.completeMission.mockResolvedValueOnce({ ringing: null, snoozed: [session(missions)] });
    await answerMath(user);
    expect(phone.completeMission).toHaveBeenCalledTimes(time);
    expect(phone.completeMission).toHaveBeenLastCalledWith(7, 11, { attempts: 1, score: 100, replaced: false, snooze: true });
    expect(await screen.findByText(/^Snoozed until/)).toBeVisible();
  }
  expect(phone.snoozeAlarm).not.toHaveBeenCalled();
});

test('snooze works at once after a finished mission, and closes a page that was opened early', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  const missions = [{ ...math, id: 11, done: false }, { ...shake, id: 12, done: false }];
  await ring({ ringing: null, snoozed: [session(missions)] });
  await user.click(screen.getByRole('button', { name: 'Do missions' }));
  await ring({ ringing: session([{ ...missions[0], done: true }, missions[1]]), snoozed: [] });
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Left: 2')).toBeVisible();
  phone.snoozeAlarm.mockReset().mockResolvedValue({ ringing: null, snoozed: [session(missions)] });
  const snooze = screen.getByRole('button', { name: /^Snooze for 5 min/ });
  await waitFor(() => expect(snooze).toBeEnabled());
  await user.click(snooze);
  expect(phone.snoozeAlarm).toHaveBeenCalledWith(7);
  expect(await screen.findByText(/^Snoozed until/)).toBeVisible();
});

test('the emergency stop needs ten seconds', async () => {
  open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: session([{ ...math, id: 11, done: false }]), snoozed: [] });
  vi.useFakeTimers();
  const press = (name) => act(async () => screen.getByRole('button', { name }).click());
  await press('Emergency stop');
  expect(screen.getByRole('button', { name: 'Please wait: 10' })).toBeDisabled();
  for (let i = 0; i < 9; i += 1) await act(async () => vi.advanceTimersByTime(1000));
  expect(screen.getByRole('button', { name: 'Please wait: 1' })).toBeDisabled();
  await act(async () => vi.advanceTimersByTime(1000));
  await press('Stop without missions');
  expect(phone.emergencyStop).toHaveBeenCalledWith(7);
});

test('the missions of a snoozed alarm can be done early', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  const snoozed = session([{ ...math, id: 11, done: false }]);
  await ring({ ringing: null, snoozed: [snoozed] });
  expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Do missions' }));
  expect(screen.getByText('Mission 1 of 1')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('No alarms yet')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Do missions' }));
  phone.completeMission.mockResolvedValueOnce(none);
  await answerMath(user);
  expect(phone.completeMission).toHaveBeenCalledWith(7, 11, expect.objectContaining({ replaced: false }));
  expect(await screen.findByText('No alarms yet')).toBeVisible();
});

test('add, change, try, sort and remove missions in the form', async () => {
  const { router, user } = open('/alarms/new');
  await user.type(await screen.findByLabelText('Name'), 'Gym');
  await user.click(screen.getByRole('link', { name: 'Add a mission' }));
  expect(screen.getAllByRole('link', { name: /./ }).filter((link) => link.closest('[role=dialog]'))).toHaveLength(10);
  await user.click(screen.getByRole('link', { name: /^Math/ }));
  const dialog = () => within(screen.getAllByRole('dialog').at(-1));
  await user.click(dialog().getByRole('radio', { name: 'Hard' }));
  await user.selectOptions(dialog().getByLabelText('How many questions'), '1');
  await user.click(dialog().getByRole('button', { name: 'Try it now' }));
  await answerMath(user);
  expect(await screen.findByText('Well done! The mission works.')).toBeVisible();
  await user.click(dialog().getAllByRole('button', { name: 'Back' })[1]);
  await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
  expect(dialog().getByRole('radio', { name: 'Hard' })).toBeChecked();
  await user.click(dialog().getByRole('button', { name: 'Add this mission' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Name')).toHaveValue('Gym');
  expect(screen.getByRole('link', { name: /1\. Math\s?Hard · Questions: 1/ })).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Add a mission' }));
  await user.click(screen.getByRole('link', { name: /^Shake/ }));
  await user.click(dialog().getByRole('button', { name: 'Add this mission' }));
  await user.click(await screen.findByRole('button', { name: 'Move up: Shake' }));
  expect(screen.getByRole('link', { name: /^1\. Shake/ })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  const [{ id }] = await alarms.listAlarms();
  expect((await alarms.getMissions(id)).map(({ missionType }) => missionType)).toEqual(['shake', 'math']);

  await act(async () => router.navigate(`/alarms/${id}`));
  await user.click(await screen.findByRole('link', { name: /^1\. Shake/ }));
  await user.click(dialog().getByRole('button', { name: 'Remove this mission' }));
  await user.click(await screen.findByRole('button', { name: 'Save alarm' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(await alarms.getMissions(id)).toMatchObject([{ missionType: 'math', config: { difficulty: 'hard', questions: 1 } }]);
  await alarms.setAlarmEnabled(id, false);
  expect(await alarms.getMissions(id)).toHaveLength(1);
}, 20_000);

test('steps: Android asks only after the button, and a no is explained', async () => {
  sensor.checkSteps.mockResolvedValue({ sensor: true, motion: true, allowed: false });
  sensor.askForSteps.mockResolvedValue({ sensor: true, motion: true, allowed: false });
  const { user } = open('/alarms/new?mission=new&type=step');
  const allow = await screen.findByRole('button', { name: 'Allow the step sensor' });
  expect(sensor.askForSteps).not.toHaveBeenCalled();
  await user.click(allow);
  expect(await screen.findByText(/still works, but it is less exact/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Add this mission' })).toBeEnabled();
});

test('item hunt: at least one thing stays chosen, and the number fits', async () => {
  const { user } = open('/alarms/new?mission=new&type=aiItemHunt');
  await user.selectOptions(await screen.findByLabelText('How many to find'), '3');
  await user.click(screen.getByRole('checkbox', { name: 'Bottle' }));
  expect(screen.getByLabelText('How many to find')).toHaveValue('2');
  await user.click(screen.getByRole('checkbox', { name: 'Cup' }));
  await user.click(screen.getByRole('checkbox', { name: 'Chair' }));
  expect(screen.getByRole('checkbox', { name: 'Chair' })).toBeChecked();
  expect(screen.getByLabelText('How many to find')).toHaveValue('1');
});

test('a barcode mission is saved only after a scan', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { user } = open('/alarms/new?mission=new&type=barcode');
  const add = await screen.findByRole('button', { name: 'Add this mission' });
  expect(add).toBeDisabled();
  expect(camera.startCamera).not.toHaveBeenCalled();
  camera.startCamera.mockRejectedValueOnce({ code: 'CAMERA_DENIED' });
  await user.click(screen.getByRole('button', { name: 'Open the camera' }));
  expect(await screen.findByText(/Allow it in the phone settings/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Open phone settings' }));
  expect(phone.openPhoneSettings).toHaveBeenCalledWith('camera');
  await user.click(screen.getByRole('button', { name: 'Open the camera' }));
  expect(camera.startCamera).toHaveBeenLastCalledWith(expect.any(HTMLElement), { mode: 'barcode', front: false, ask: true });
  await onCode('https://example.com');
  expect(screen.getByText('https://example.com')).toBeVisible();
  expect(add).toBeEnabled();
});

test('a photo mission is saved only after a photo', async () => {
  camera.savePhoto.mockResolvedValue({ photoId: 9, image: 'data:image/jpeg;base64,y' });
  const { user } = open('/alarms/new?mission=new&type=photo');
  const add = await screen.findByRole('button', { name: 'Add this mission' });
  expect(add).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Open the camera' }));
  const take = await screen.findByRole('button', { name: 'Take photo' });
  await waitFor(() => expect(take).toBeEnabled());
  await user.click(take);
  expect(await screen.findByAltText('Your saved photo')).toBeVisible();
  expect(add).toBeEnabled();
});
