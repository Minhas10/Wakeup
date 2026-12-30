import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import AppProvider from '../../src/app/providers/AppProvider.jsx';
import { routes } from '../../src/app/router.jsx';
import * as appearance from '../../src/services/native/appearanceNative.js';
import { useAlarmStore } from '../../src/store/alarmStore.js';
import { useSettingsStore as store } from '../../src/store/settingsStore.js';

beforeEach(() => {
  vi.restoreAllMocks();
  store.setState(store.getInitialState(), true);
  useAlarmStore.setState(useAlarmStore.getInitialState(), true);
});

function open(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<AppProvider><RouterProvider router={router} /></AppProvider>);
  return router;
}

async function openAsKnownUser(path) {
  await store.getState().finishOnboarding();
  store.setState(store.getInitialState(), true);
  return open(path);
}

test('a new user goes through onboarding to Home', async () => {
  const user = userEvent.setup();
  const router = open('/settings');
  expect(await screen.findByRole('heading', { name: 'Really wake up' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('button', { name: 'Get started' }));
  expect(await screen.findByText('No alarms yet')).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
});

test('a known user skips onboarding and can use every tab', async () => {
  const user = userEvent.setup();
  await openAsKnownUser('/onboarding');
  expect(await screen.findByText('No alarms yet')).toBeVisible();
  for (const name of ['Sleep', 'Statistics', 'Settings']) {
    await user.click(screen.getByRole('link', { name }));
    expect(screen.getByRole('heading', { level: 1, name })).toBeVisible();
    expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }
});

test('an unknown address opens Home', async () => {
  const router = await openAsKnownUser('/nothing-here');
  expect(await screen.findByText('No alarms yet')).toBeVisible();
  expect(router.state.location.pathname).toBe('/');
});

test('a dark phone never sees a white page while the settings are read', async () => {
  window.matchMedia.mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  open();
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('dark');
  // The next test needs a store that nobody else is filling.
  await waitFor(() => expect(useAlarmStore.getState().status).toBe('ready'));
});

test('the start picture ends only when the settings and the alarms are read', async () => {
  const show = vi.spyOn(appearance, 'showNativePage').mockResolvedValue();
  let answer;
  const load = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
  useAlarmStore.setState({ status: 'loading', load });
  open();
  await waitFor(() => expect(store.getState().ready).toBe(true));
  expect(load).toHaveBeenCalled();
  expect(show).not.toHaveBeenCalled();
  act(() => useAlarmStore.setState({ status: 'ready' }));
  expect(show).toHaveBeenCalledTimes(1);
  answer();
});

test('changing theme and language works at once', async () => {
  const user = userEvent.setup();
  await openAsKnownUser('/settings');
  await user.click(await screen.findByRole('radio', { name: 'Dark' }));
  expect(document.documentElement).toHaveClass('dark');
  await user.click(screen.getByRole('radio', { name: 'বাংলা' }));
  expect(screen.getByRole('heading', { level: 1, name: 'সেটিংস' })).toBeVisible();
  expect(document.documentElement).toHaveAttribute('lang', 'bn');
});
