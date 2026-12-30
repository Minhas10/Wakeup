import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import AppProvider from '../../src/app/providers/AppProvider.jsx';
import { routes } from '../../src/app/router.jsx';
import * as alarms from '../../src/services/alarm/alarmService.js';
import * as phone from '../../src/services/alarm/ringService.js';
import * as sounds from '../../src/services/alarm/soundService.js';
import { browserStorageAdapter as storage } from '../../src/services/database/adapters/browserStorageAdapter.js';
import { useAlarmStore } from '../../src/store/alarmStore.js';
import { usePhoneStore } from '../../src/store/phoneStore.js';
import { useRingStore } from '../../src/store/ringStore.js';
import { useSettingsStore } from '../../src/store/settingsStore.js';

// The Android side is replaced. It has its own Kotlin and emulator tests.
vi.mock('../../src/services/alarm/ringService.js');
vi.mock('../../src/services/alarm/soundService.js', async (original) => ({
  soundErrorKey: (await original()).soundErrorKey,
  listSounds: vi.fn(), importSound: vi.fn(), deleteSound: vi.fn(), playPreview: vi.fn(), stopPreview: vi.fn(),
}));

const fine = { exactAlarm: true, notifications: true, fullScreen: true, volume: true, battery: true };
const none = { ringing: null, snoozed: [] };
const session = {
  id: 7, label: 'Work', scheduledAt: new Date(2026, 0, 5, 7, 30).getTime(), ringAt: Date.now(), snoozesLeft: 2, snoozeMinutes: 5, test: false,
  stoppable: true, snoozable: true, missions: [],
};
const values = {
  hour: 7, minute: 30, label: 'Work', repeatMask: 127, volume: 80, fadeDuration: 30, vibration: true, snoozeMinutes: 5, snoozeLimit: 3,
  soundRef: 'default', voiceLabel: false, autoDismissMinutes: 30, wakeCheckMinutes: 0,
};
let report;

beforeEach(async () => {
  for (const { id } of await alarms.listAlarms()) await alarms.deleteAlarm(id);
  for (const store of [useAlarmStore, useSettingsStore]) store.setState(store.getInitialState(), true);
  usePhoneStore.setState({ check: null });
  useRingStore.setState({ ringing: null, snoozed: [], checking: [], failed: false });
  phone.canRing.mockReturnValue(true);
  phone.checkPhone.mockResolvedValue(fine);
  phone.askForNotifications.mockResolvedValue(fine);
  // The real store starts watching once, so the same callback is used in every test.
  phone.watchActiveAlarm.mockImplementation(async (onChange) => {
    report = onChange;
  });
  sounds.listSounds.mockResolvedValue([]);
  for (const name of ['stopPreview', 'playPreview', 'deleteSound']) sounds[name].mockResolvedValue({});
  await useSettingsStore.getState().finishOnboarding();
});

function open(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<AppProvider><RouterProvider router={router} /></AppProvider>);
  return { router, user: userEvent.setup() };
}
const ring = (state) => act(async () => report(state));

test('a ringing alarm covers the app and stops', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: session, snoozed: [] });
  expect(screen.getByText('Work')).toBeVisible();
  expect(screen.getByText(/^Alarm for 7:30/)).toBeVisible();
  expect(screen.getByText('No alarms yet')).not.toBeVisible();
  const stop = screen.getByRole('button', { name: 'Stop' });
  expect(stop).toBeDisabled();
  await waitFor(() => expect(stop).toBeEnabled());
  phone.stopAlarm.mockResolvedValue(none);
  await user.click(stop);
  expect(phone.stopAlarm).toHaveBeenCalledWith(7);
  expect(await screen.findByText('No alarms yet')).toBeVisible();
});

test('snooze shows when the alarm rings again, and Home can stop it', async () => {
  const { user } = open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: session, snoozed: [] });
  const snooze = screen.getByRole('button', { name: /^Snooze for 5 min/ });
  expect(snooze).toHaveTextContent('Left: 2');
  await waitFor(() => expect(snooze).toBeEnabled());
  phone.snoozeAlarm.mockResolvedValue({ ringing: null, snoozed: [{ ...session, ringAt: new Date(2026, 0, 5, 7, 36).getTime() }] });
  await user.click(snooze);
  expect(await screen.findByText(/^Snoozed until 7:36/)).toBeVisible();
  phone.stopAlarm.mockResolvedValue(none);
  await user.click(screen.getByRole('button', { name: 'Stop' }));
  await waitFor(() => expect(screen.queryByText(/^Snoozed until/)).not.toBeInTheDocument());
});

test('no snooze button when none is left', async () => {
  open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: { ...session, snoozesLeft: 0, label: '' }, snoozed: [] });
  expect(screen.getByText('Time to wake up')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Snooze/ })).not.toBeInTheDocument();
});

test('a failed stop says so and keeps the buttons', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { user } = open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: session, snoozed: [] });
  const stop = screen.getByRole('button', { name: 'Stop' });
  await waitFor(() => expect(stop).toBeEnabled());
  phone.stopAlarm.mockRejectedValue(new Error('x'));
  await user.click(stop);
  expect(await screen.findByText(/That did not work/)).toBeVisible();
  expect(stop).toBeEnabled();
});

test('an alarm that rings during editing does not lose the form', async () => {
  const { user } = open('/alarms/new');
  await user.type(await screen.findByLabelText('Name'), 'Half done');
  await ring({ ringing: session, snoozed: [] });
  expect(screen.getByText('Work')).toBeVisible();
  await ring(none);
  expect(screen.getByLabelText('Name')).toHaveValue('Half done');
  expect(screen.getByLabelText('Name')).toBeVisible();
});

test('saving asks for notifications, and the warning goes away with a yes', async () => {
  phone.checkPhone.mockResolvedValue({ ...fine, notifications: false });
  let answer;
  phone.askForNotifications.mockReturnValue(new Promise((resolve) => {
    answer = resolve;
  }));
  open('/alarms/new');
  fireEvent.click(await screen.findByRole('button', { name: 'Save alarm' }));
  expect(await screen.findByText(/may not be seen or heard/)).toBeVisible();
  await act(async () => answer(fine));
  expect(screen.queryByText(/may not be seen or heard/)).not.toBeInTheDocument();
});

test('Home warns only when an alarm is on and something is wrong', async () => {
  phone.checkPhone.mockResolvedValue({ ...fine, notifications: false });
  await alarms.saveAlarm(values);
  const { user } = open();
  expect(await screen.findByText(/may not be seen or heard/)).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'See what to change' }));
  await user.click(await screen.findByRole('button', { name: 'Open phone settings' }));
  expect(phone.openPhoneSettings).toHaveBeenCalledWith('notifications');
});

test('Home warns when Autostart is off, and Settings opens its page', async () => {
  phone.checkPhone.mockResolvedValue({ ...fine, autostart: 'off' });
  await alarms.saveAlarm(values);
  const { user } = open();
  await user.click(await screen.findByRole('link', { name: 'See what to change' }));
  expect(await screen.findByText(/Turn on Autostart for WakeUp/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Open phone settings' }));
  expect(phone.openPhoneSettings).toHaveBeenCalledWith('autostart');
});

test.each([
  ['on', /may start WakeUp for an alarm/, 0],
  ['unknown', /cannot read this setting/, 1],
])('Settings shows Autostart: %s', async (autostart, text, buttons) => {
  phone.checkPhone.mockResolvedValue({ ...fine, autostart });
  open('/settings');
  expect(await screen.findByText(text)).toBeVisible();
  expect(screen.queryAllByRole('button', { name: 'Open phone settings' })).toHaveLength(buttons);
});

test('phones without Autostart do not see it', async () => {
  open('/settings');
  expect(await screen.findByText('Alarm volume')).toBeVisible();
  expect(screen.queryByText('Autostart')).not.toBeInTheDocument();
});

test.each([['on'], ['unknown'], [undefined]])('Home does not warn with Autostart %s', async (autostart) => {
  phone.checkPhone.mockResolvedValue({ ...fine, autostart });
  await alarms.saveAlarm(values);
  open();
  await screen.findByText('Work');
  await waitFor(() => expect(usePhoneStore.getState().check).not.toBeNull());
  expect(screen.queryByText(/may not be seen or heard/)).not.toBeInTheDocument();
});

test('no warning when the phone is ready', async () => {
  phone.checkPhone.mockResolvedValue({ ...fine, battery: false });
  await alarms.saveAlarm(values);
  open();
  await screen.findByText('Work');
  await waitFor(() => expect(phone.checkPhone).toHaveBeenCalled());
  expect(screen.queryByText(/may not be seen or heard/)).not.toBeInTheDocument();
});

test('a browser says that nothing rings here', async () => {
  phone.canRing.mockReturnValue(false);
  await alarms.saveAlarm(values);
  open();
  expect(await screen.findByText(/browser preview/)).toBeVisible();
});

test('test alarm starts from the edit screen', async () => {
  const { id } = await alarms.saveAlarm(values);
  phone.testAlarm.mockResolvedValue({ ringing: null, snoozed: [{ ...session, test: true }] });
  const { user } = open(`/alarms/${id}`);
  await user.click(await screen.findByRole('button', { name: 'Test: ring in 10 seconds' }));
  expect(phone.testAlarm).toHaveBeenCalledWith(id);
  expect(await screen.findByText(/^Test alarm rings at/)).toBeVisible();
});

test('listen to, add, save and delete an own sound', async () => {
  const song = { id: 3, name: 'My song', ref: 'media:3' };
  const { user } = open('/alarms/new');
  await user.click(await screen.findByRole('button', { name: 'Listen: WakeUp bells' }));
  expect(sounds.playPreview).toHaveBeenCalledWith('builtin', 80);
  await user.click(await screen.findByRole('button', { name: 'Stop listening: WakeUp bells' }));
  expect(sounds.stopPreview).toHaveBeenCalled();

  sounds.importSound.mockResolvedValue(song);
  sounds.listSounds.mockResolvedValue([song]);
  await user.click(screen.getByRole('button', { name: 'Add your own audio' }));
  expect(await screen.findByRole('radio', { name: 'My song' })).toBeChecked();

  sounds.listSounds.mockResolvedValue([]);
  await user.click(screen.getByRole('button', { name: 'Delete: My song' }));
  await user.click(await screen.findByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('radio', { name: 'My song' })).not.toBeInTheDocument());
  expect(sounds.deleteSound).toHaveBeenCalledWith(3);
  expect(screen.getByRole('radio', { name: "Phone's alarm sound" })).toBeChecked();
});

test('a bad sound file gives a clear message, and going back changes nothing', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { user } = open('/alarms/new');
  sounds.importSound.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'SOUND_UNUSABLE' })).mockResolvedValueOnce(null);
  const add = await screen.findByRole('button', { name: 'Add your own audio' });
  await user.click(add);
  expect(await screen.findByText(/cannot be played as an alarm/)).toBeVisible();
  await user.click(add);
  await waitFor(() => expect(screen.queryByText(/cannot be played as an alarm/)).not.toBeInTheDocument());
  expect(screen.getByRole('radio', { name: "Phone's alarm sound" })).toBeChecked();
});

test('Statistics lists finished alarms', async () => {
  vi.spyOn(storage, 'getHistory').mockResolvedValue([
    { id: 2, label: 'Work', scheduledAt: session.scheduledAt, startedAt: session.scheduledAt, stoppedAt: session.scheduledAt + 660_000, outcome: 'stopped', snoozeCount: 2, missions: [] },
    { id: 1, label: '', scheduledAt: session.scheduledAt - 86_400_000, startedAt: null, stoppedAt: null, outcome: 'missed', snoozeCount: 0, missions: [] },
  ]);
  open('/statistics');
  expect(await screen.findByText('Stopped')).toBeVisible();
  expect(screen.getByText(/after 11 min · Snoozed 2 ×/)).toBeVisible();
  expect(screen.getByText('Missed')).toBeVisible();
  // These alarms are older than the chosen days.
  expect(screen.getByText('No alarm rang in this time.')).toBeVisible();
});

test('Statistics shows the numbers of the chosen days', async () => {
  const day = 86_400_000;
  const row = (id, daysAgo, change) => {
    const time = Date.now() - daysAgo * day - 1000;
    return { id, label: '', scheduledAt: time, startedAt: time, stoppedAt: time + 120_000, outcome: 'stopped', snoozeCount: 1, missions: [{ missionType: 'math', status: 'completed', startedAt: 0, completedAt: 30_000 }], ...change };
  };
  vi.spyOn(storage, 'getHistory').mockResolvedValue([row(1, 0), row(2, 1, { outcome: 'timedOut', missions: [] }), ...Array.from({ length: 12 }, (_, index) => row(index + 3, 20))]);
  vi.spyOn(storage, 'getSleepSessions').mockResolvedValue([{ id: 1, endedAt: Date.now(), estimatedSleepMs: 7.5 * 3_600_000, sleepScore: 81 }]);
  const { user } = open('/statistics');
  expect(await screen.findByText('1 of 2')).toBeVisible();
  expect(screen.getByText('1 × · about 30 sec')).toBeVisible();
  expect(screen.getByText('7 hr 30 min')).toBeVisible();
  const chart = screen.getByRole('slider', { name: 'Day' });
  fireEvent.change(chart, { target: { value: '5' } });
  expect(chart).toHaveAttribute('aria-valuetext', expect.stringMatching(/: stopped 0 of 1$/));
  fireEvent.change(chart, { target: { value: '0' } });
  expect(chart).toHaveAttribute('aria-valuetext', expect.stringMatching(/: no alarm$/));
  await user.click(screen.getByRole('radio', { name: '30 days' }));
  expect(screen.getByText('13 of 14')).toBeVisible();
  const list = screen.getByRole('heading', { name: 'Recent alarms' }).closest('section');
  expect(list.querySelectorAll('li')).toHaveLength(10);
  await user.click(screen.getByRole('button', { name: 'Show more' }));
  expect(list.querySelectorAll('li')).toHaveLength(14);
});

test('the wake-up check waits on Home, then asks on every page', async () => {
  const { user } = open('/settings');
  await screen.findByRole('heading', { name: 'Settings' });
  const check = { ...session, asking: false, nextAt: new Date(2026, 0, 5, 7, 40).getTime() };
  await ring({ ringing: null, snoozed: [], checking: [check] });
  expect(screen.queryByText('Are you awake?')).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Home' }));
  expect(await screen.findByText(/^Wake-up check at 7:40/)).toBeVisible();

  await ring({ ringing: null, snoozed: [], checking: [{ ...check, asking: true, nextAt: new Date(2026, 0, 5, 7, 42).getTime() }] });
  expect(screen.getByText('Are you awake?')).toBeVisible();
  expect(screen.getByText(/rings again at 7:42/)).toBeVisible();
  const button = screen.getByRole('button', { name: "I'm awake" });
  expect(button).toBeDisabled();
  await waitFor(() => expect(button).toBeEnabled());
  phone.confirmAwake.mockResolvedValue({ ...none, checking: [] });
  await user.click(button);
  expect(phone.confirmAwake).toHaveBeenCalledWith(7);
  expect(await screen.findByText('No alarms yet')).toBeVisible();
});

test('a ringing alarm covers the wake-up check of another one', async () => {
  open();
  await screen.findByText('No alarms yet');
  await ring({ ringing: { ...session, id: 8, label: 'Second' }, snoozed: [], checking: [{ ...session, asking: true, nextAt: Date.now() }] });
  expect(screen.getByText('Second')).toBeVisible();
  expect(screen.queryByText('Are you awake?')).not.toBeInTheDocument();
});
