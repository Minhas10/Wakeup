import { Capacitor } from '@capacitor/core';
import { androidStorageAdapter } from './adapters/androidStorageAdapter.js';

/** Room on Android. The browser adapter is loaded only outside Android. */
export async function getStorage() {
  if (Capacitor.isNativePlatform()) return androidStorageAdapter;
  return (await import('./adapters/browserStorageAdapter.js')).browserStorageAdapter;
}
