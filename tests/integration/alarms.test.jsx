import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import AppProvider from '../../src/app/providers/AppProvider.jsx';
import { routes } from '../../src/app/router.jsx';
import * as service from '../../src/services/alarm/alarmService.js';
import { browserStorageAdapter as storage } from '../../src/services/database/adapters/browserStorageAdapter.js';
import { useAlarmStore } from '../../src/store/alarmStore.js';
import { useSettingsStore } from '../../src/store/settingsStore.js';

const values = {
  hour: 7, minute: 30, label: 'Work', repeatMask: 127, volume: 80, fadeDuration: 30, vibration: true, snoozeMinutes: 5, snoozeLimit: 3,
  soundRef: 'default', voiceLabel: false, autoDismissMinutes: 30, wakeCheckMinutes: 0,
};

beforeEach(async () => {
  for (const { id } of await service.listAlarms()) await service.deleteAlarm(id);
  useAlarmStore.setState(useAlarmStore.getInitialState(), true);
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  await useSettingsStore.getState().finishOnboarding();
});

function open(...entries) {
  const router = createMemoryRouter(routes, { initialEntries: ['/', ...entries], initialIndex: entries.length });
  render(<AppProvider><RouterProvider router={router} /></AppProvider>);
  return { router, user: userEvent.setup() };
}

test('make a weekly alarm from Home', async () => {
  const { router, user } = open();
  await user.click(await screen.findByRole('link', { name: 'New alarm' }));
  fireEvent.change(screen.getByLabelText('Alarm time'), { target: { value: '05:45' } });
  await user.click(screen.getByRole('checkbox', { name: 'Monday' }));
  await user.click(screen.getByRole('checkbox', { name: 'Sunday' }));
  await user.type(screen.getByLabelText('Name'), 'Gym');
  await user.selectOptions(screen.getByLabelText('How many times'), '0');
  expect(screen.queryByLabelText('Snooze length')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Wake-up check')).toHaveDisplayValue('Off');
  await user.selectOptions(screen.getByLabelText('Wake-up check'), 'After 5 min');
  await user.click(screen.getByRole('switch', { name: 'Vibration' }));
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));

  expect(await screen.findByText('Gym')).toBeVisible();
  expect(within(screen.getByRole('link', { name: /Gym/ })).getByText('Mon, Sun')).toBeVisible();
  const next = within(screen.getByRole('region', { name: 'Next alarm' }));
  expect(next.getByText(/^5:45\sAM$/)).toBeVisible();
  expect(next.getByText(/^in \d/)).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
  expect(await service.listAlarms()).toMatchObject([
    { hour: 5, minute: 45, repeatMask: 65, label: 'Gym', snoozeLimit: 0, vibration: false, volume: 80, wakeCheckMinutes: 5 },
  ]);
});

test('edit opens with the saved values and keeps the same alarm', async () => {
  const { id } = await service.saveAlarm(values);
  const { user } = open(`/alarms/${id}`);
  expect(await screen.findByLabelText('Alarm time')).toHaveValue('07:30');
  const name = screen.getByLabelText('Name');
  await user.clear(name);
  await user.type(name, 'Office');
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  expect(await screen.findByText('Office')).toBeVisible();
  expect(await service.listAlarms()).toMatchObject([{ id, label: 'Office', hour: 7 }]);
});

test('the time is shown with AM and PM while it is edited', async () => {
  const { id } = await service.saveAlarm({ ...values, hour: 14, minute: 38 });
  const { user } = open(`/alarms/${id}`);
  expect(await screen.findByText(/^2:38\sPM$/)).toBeVisible();
  for (const [value, text] of [['00:05', /^12:05\sAM$/], ['12:00', /^12:00\sPM$/], ['21:15', /^9:15\sPM$/]]) {
    fireEvent.change(screen.getByLabelText('Alarm time'), { target: { value } });
    expect(screen.getByText(text)).toBeVisible();
  }
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  await waitFor(async () => expect(await service.listAlarms()).toMatchObject([{ id, hour: 21, minute: 15 }]));
});

test('an empty time is not saved', async () => {
  const { user } = open('/alarms/new');
  fireEvent.change(await screen.findByLabelText('Alarm time'), { target: { value: '' } });
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  expect(await screen.findByText('Please choose a time.')).toBeVisible();
  expect(await service.listAlarms()).toEqual([]);
});

test('turn an alarm off and on', async () => {
  const { id } = await service.saveAlarm(values);
  const { user } = open();
  const control = await screen.findByRole('switch', { name: /Alarm at 7:30/ });
  expect(control).toBeChecked();
  await user.click(control);
  await waitFor(() => expect(control).not.toBeChecked());
  expect((await service.getAlarm(id)).enabled).toBe(false);
  expect(screen.queryByText(/^Next:/)).not.toBeInTheDocument();
  await user.click(control);
  await waitFor(() => expect(control).toBeChecked());
});

test('delete asks first', async () => {
  const { id } = await service.saveAlarm(values);
  const { user } = open(`/alarms/${id}`);
  await user.click(await screen.findByRole('button', { name: 'Delete' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(await service.listAlarms()).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await user.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1));
  expect(await screen.findByText('No alarms yet')).toBeVisible();
  expect(await service.listAlarms()).toEqual([]);
});

test('duplicate opens the copy', async () => {
  const { id } = await service.saveAlarm(values);
  const { router, user } = open(`/alarms/${id}`);
  await user.click(await screen.findByRole('button', { name: 'Duplicate' }));
  await waitFor(() => expect(router.state.location.pathname).not.toBe(`/alarms/${id}`));
  expect(await screen.findByLabelText('Name')).toHaveValue('Work');
  expect((await service.listAlarms()).map((alarm) => alarm.enabled)).toEqual([true, false]);
});

test('leaving with changes asks first', async () => {
  const { router, user } = open('/alarms/new');
  await user.type(await screen.findByLabelText('Name'), 'x');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByText('Leave without saving?')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(router.state.location.pathname).toBe('/alarms/new');
  expect(screen.getByLabelText('Name')).toHaveValue('x');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Leave' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

test('leaving without changes does not ask', async () => {
  const { router, user } = open('/alarms/new');
  await user.click(await screen.findByRole('button', { name: 'Back' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

test('a failed save keeps the form and says so', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(storage, 'saveAlarm').mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'STORAGE_FAILED' }));
  const { user } = open('/alarms/new');
  await user.type(await screen.findByLabelText('Name'), 'Keep me');
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  expect(await screen.findByText(/could not be saved on your phone/)).toBeVisible();
  expect(screen.getByLabelText('Name')).toHaveValue('Keep me');
  await user.click(screen.getByRole('button', { name: 'Save alarm' }));
  expect(await screen.findByText('Keep me')).toBeVisible();
});

test('an alarm that does not exist shows a message', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  open('/alarms/99999');
  expect(await screen.findByText('This alarm no longer exists.')).toBeVisible();
});

test('Home shows three alarms and links to all of them', async () => {
  for (const hour of [6, 7, 8, 9]) await service.saveAlarm({ ...values, hour, label: `A${hour}` });
  const { user } = open();
  await user.click(await screen.findByRole('link', { name: 'See all 4 alarms' }));
  expect(await screen.findByText('A9')).toBeVisible();
});

test('a list that cannot load offers a retry', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await service.saveAlarm(values);
  const broken = vi.spyOn(storage, 'getAlarms').mockRejectedValue(new Error('locked'));
  const { user } = open();
  const retry = await screen.findByRole('button', { name: 'Try again' });
  broken.mockRestore();
  await user.click(retry);
  expect(await screen.findByText('Work')).toBeVisible();
});

test('delete with unsaved changes does not ask about them afterwards', async () => {
  const { id } = await service.saveAlarm(values);
  const { router, user } = open(`/alarms/${id}`);
  await user.type(await screen.findByLabelText('Name'), 'x');
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await user.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1));
  expect(await screen.findByText('No alarms yet')).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
  expect(screen.queryByText('Leave without saving?')).not.toBeInTheDocument();
});

test('a copy needs saved changes', async () => {
  const { id } = await service.saveAlarm(values);
  const { user } = open(`/alarms/${id}`);
  await user.type(await screen.findByLabelText('Name'), 'x');
  expect(screen.getByRole('button', { name: 'Duplicate' })).toBeDisabled();
  expect(screen.getByText('Save your changes first to test or copy this alarm.')).toBeVisible();
});

test('two fast taps on save make one alarm', async () => {
  open('/alarms/new');
  const form = (await screen.findByRole('button', { name: 'Save alarm' })).closest('form');
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(await screen.findByRole('switch', { name: /Alarm at/ })).toBeVisible();
  expect(await service.listAlarms()).toHaveLength(1);
});
