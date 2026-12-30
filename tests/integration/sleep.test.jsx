import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import AppProvider from '../../src/app/providers/AppProvider.jsx';
import { routes } from '../../src/app/router.jsx';
import * as phone from '../../src/services/alarm/ringService.js';
import { browserStorageAdapter as storage } from '../../src/services/database/adapters/browserStorageAdapter.js';
import { WakeUpSleep as engine } from '../../src/services/native/sleepNative.js';
import { usePhoneStore } from '../../src/store/phoneStore.js';
import { useSettingsStore } from '../../src/store/settingsStore.js';
import { useSleepStore } from '../../src/store/sleepStore.js';

// The Android side is replaced. It has its own Kotlin and emulator tests.
vi.mock('../../src/services/alarm/ringService.js');

const HOUR = 3_600_000;
const fine = { exactAlarm: true, notifications: true, fullScreen: true, volume: true, battery: true };
const idle = { session: null, listening: false, sound: null, microphoneAllowed: false, feelsMovement: true };
const start = new Date(2026, 0, 5, 23, 0).getTime();
const night = {
  id: 4, startedAt: start, endedAt: start + 8 * HOUR, estimatedSleepMs: 7 * HOUR, sleepLatencyMs: HOUR / 4, awakeDurationMs: HOUR / 2,
  sleepScore: 87, trackingMode: 'movement', audioEnabled: true, lastSeenAt: start + 8 * HOUR,
};
const events = [
  { eventType: 'movement', occurredAt: start, durationMs: 30_000 },
  { eventType: 'awake', occurredAt: start + 3 * HOUR, durationMs: HOUR / 2 },
  { eventType: 'snore', occurredAt: start + 5 * HOUR, durationMs: 600_000 },
];

beforeEach(async () => {
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useSleepStore.setState(idle);
  usePhoneStore.setState({ check: null });
  phone.canRing.mockReturnValue(true);
  phone.checkPhone.mockResolvedValue(fine);
  phone.askForNotifications.mockResolvedValue(fine);
  phone.watchActiveAlarm.mockResolvedValue(undefined);
  for (const name of ['startSleep', 'stopSleep', 'askForMicrophone', 'playSound', 'stopSound', 'setBedtime']) engine[name].mockReset().mockResolvedValue({});
  engine.getBedtime.mockResolvedValue({ enabled: false, hour: 22, minute: 30, repeatMask: 127 });
  vi.spyOn(storage, 'getSleepSessions').mockResolvedValue([]);
  vi.spyOn(storage, 'getSleepSession').mockResolvedValue({ session: night, events });
  vi.spyOn(storage, 'deleteSleepSession').mockResolvedValue(undefined);
  await useSettingsStore.getState().finishOnboarding();
});

function open(path) {
  const router = createMemoryRouter(routes, { initialEntries: ['/', path], initialIndex: 1 });
  render(<AppProvider><RouterProvider router={router} /></AppProvider>);
  return { router, user: userEvent.setup() };
}
const report = (state) => act(async () => useSleepStore.setState(state));
const button = (name) => screen.findByRole('button', { name });

test('the night starts without the microphone, ends after a question and opens its report', async () => {
  const { router, user } = open('/sleep');
  expect(await screen.findByText('No alarm is set.')).toBeVisible();
  expect(screen.getByText(/In the morning you see your first report/)).toBeVisible();
  await user.click(await button('Start sleep'));
  expect(engine.startSleep).toHaveBeenCalledWith({ snoring: false });
  expect(engine.askForMicrophone).not.toHaveBeenCalled();

  await report({ session: { ...night, startedAt: Date.now() - HOUR, endedAt: null, audioEnabled: false } });
  expect(screen.getByText('Good night')).toBeVisible();
  expect(screen.queryByText(/snoring/)).toBeNull();
  await user.click(await button("I'm awake"));
  expect(engine.stopSleep).not.toHaveBeenCalled();
  engine.stopSleep.mockResolvedValue({ session: night });
  await user.click(await button('End the night'));
  await waitFor(() => expect(router.state.location.pathname).toBe('/sleep/4'));
  expect(await screen.findByText('Sleep score')).toBeVisible();
});

test('a night that is too short is not saved, and the page says so', async () => {
  const { router, user } = open('/sleep');
  await button('Start sleep');
  await report({ session: { ...night, startedAt: Date.now(), endedAt: null } });
  engine.stopSleep.mockResolvedValue({ session: null });
  await user.click(await button("I'm awake"));
  await user.click(await button('End the night'));
  expect(await screen.findByText(/less than 10 minutes/)).toBeVisible();
  expect(router.state.location.pathname).toBe('/sleep');
});

test('snoring needs the microphone, and a refusal is explained', async () => {
  const { user } = open('/sleep');
  const toggle = await screen.findByRole('switch', { name: 'Listen for snoring' });
  engine.askForMicrophone.mockResolvedValue({ allowed: false });
  await user.click(toggle);
  expect(await screen.findByText(/The microphone is not allowed/)).toBeVisible();
  expect(toggle).not.toBeChecked();
  await user.click(await button('Open phone settings'));
  expect(phone.openPhoneSettings).toHaveBeenCalledWith('microphone');

  engine.askForMicrophone.mockResolvedValue({ allowed: true });
  await user.click(toggle);
  await waitFor(() => expect(toggle).toBeChecked());
  await user.click(await button('Start sleep'));
  expect(engine.startSleep).toHaveBeenCalledWith({ snoring: true });

  // The user can take the permission away in the phone settings.
  await report({ microphoneAllowed: false });
  expect(toggle).not.toBeChecked();
});

test('a failed start is not hidden', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  engine.startSleep.mockRejectedValue(new Error('no'));
  const { user } = open('/sleep');
  await user.click(await button('Start sleep'));
  expect(await screen.findByText('This did not work. Please try again.')).toBeVisible();
  expect(await button('Start sleep')).toBeEnabled();
});

test('a sound plays, changes its timer, and stops', async () => {
  const { user } = open('/sleep/sounds');
  await user.click(await button('Rain'));
  expect(engine.playSound).toHaveBeenLastCalledWith({ name: 'rain', volume: 50, minutes: 30 });
  await report({ sound: { name: 'rain', volume: 50, endsAt: Date.now() + 1_800_000 } });
  expect(screen.getByText(/^Stops at/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText('Stop after'), '0');
  expect(engine.playSound).toHaveBeenLastCalledWith({ name: 'rain', volume: 50, minutes: 0 });

  // A new volume keeps the rest of the timer.
  fireEvent.change(screen.getByRole('slider'), { target: { value: '80' } });
  await waitFor(() => expect(engine.playSound).toHaveBeenLastCalledWith({ name: 'rain', volume: 80, minutes: 30 }));
  await user.click(await button('Stop sound'));
  expect(engine.stopSound).toHaveBeenCalled();
});

test('the bedtime reminder is saved at once and asks for notifications', async () => {
  const { user } = open('/sleep/bedtime');
  await user.click(await screen.findByRole('switch', { name: 'Remind me to go to bed' }));
  expect(engine.setBedtime).toHaveBeenLastCalledWith({ enabled: true, hour: 22, minute: 30, repeatMask: 127 });
  await waitFor(() => expect(phone.askForNotifications).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText('Bedtime'), { target: { value: '21:15' } });
  expect(engine.setBedtime).toHaveBeenLastCalledWith({ enabled: true, hour: 21, minute: 15, repeatMask: 127 });
  expect(screen.getByText(/^9:15\sPM$/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Bedtime'), { target: { value: '' } });
  expect(engine.setBedtime).toHaveBeenCalledTimes(2);
});

test('the report shows the numbers, the chart and the warning about estimates', async () => {
  open('/sleep/4');
  const score = (await screen.findByText('Sleep score')).closest('section');
  expect(within(score).getByText('87')).toBeVisible();
  for (const name of ['In bed', 'Asleep', 'Fell asleep after', 'Awake in the night']) expect(screen.getByText(name)).toBeVisible();
  expect(screen.getByText(/not a medical measurement/)).toBeVisible();
  expect(screen.queryByText('Not tracked')).toBeNull();
  const chart = screen.getByRole('slider', { name: 'Time of the night' });
  fireEvent.change(chart, { target: { value: '19' } });
  expect(chart.getAttribute('aria-valuetext')).toMatch(/Awake, no movement$/);
});

test('missing time is shown, and there is a reason instead of a score', async () => {
  storage.getSleepSession.mockResolvedValue({
    session: { ...night, estimatedSleepMs: null, sleepLatencyMs: null, awakeDurationMs: null, sleepScore: null, audioEnabled: false },
    events: [{ eventType: 'gap', occurredAt: start + HOUR, durationMs: 5 * HOUR }],
  });
  const { user } = open('/sleep/4');
  expect(await screen.findByText(/Too much of the night is missing/)).toBeVisible();
  expect(screen.queryByText('Asleep')).toBeNull();
  expect(screen.queryByText('Possible snoring')).toBeNull();
  await user.click(await button('Open phone settings'));
  expect(phone.openPhoneSettings).toHaveBeenCalledWith('battery');
});

test('a night can be deleted after a question', async () => {
  const { router, user } = open('/sleep/4');
  await user.click(await button('Delete this night'));
  expect(storage.deleteSleepSession).not.toHaveBeenCalled();
  await user.click(await button('Delete'));
  expect(storage.deleteSleepSession).toHaveBeenCalledWith(4);
  await waitFor(() => expect(router.state.location.pathname).not.toBe('/sleep/4'));
});

test('a browser says that sleep needs the Android app', async () => {
  phone.canRing.mockReturnValue(false);
  open('/sleep');
  expect(await screen.findByText(/only in the Android app/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Start sleep' })).toBeNull();
});
