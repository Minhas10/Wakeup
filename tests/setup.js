import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// The usual 1 second is too short on a busy computer. A test that finds its text goes on at once.
configure({ asyncUtilTimeout: 5000 });

// Tests have no Android side. A test that needs the sleep engine replaces these answers.
vi.mock('../src/services/native/sleepNative.js', () => ({
  WakeUpSleep: {
    addListener: vi.fn(async () => ({ remove: async () => {} })),
    getSleepState: vi.fn(async () => ({ session: null, listening: false, sound: null, microphoneAllowed: false, feelsMovement: true })),
    startSleep: vi.fn(), stopSleep: vi.fn(), askForMicrophone: vi.fn(), playSound: vi.fn(), stopSound: vi.fn(),
    getBedtime: vi.fn(async () => ({ enabled: false, hour: 22, minute: 30, repeatMask: 127 })), setBedtime: vi.fn(),
  },
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  // jsdom may not have modal dialogs.
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
  // jsdom has no matchMedia.
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);
