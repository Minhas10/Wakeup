import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useRingStore } from '../store/ringStore.js';
import { useGoBack } from './useGoBack.js';

const ROOTS = ['/', '/onboarding'];
const TABS = ['/sleep', '/statistics', '/settings'];

/** Android back button: Home goes to the background, a tab goes Home, other screens go back one step. */
export function useBackButton() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    const listener = App.addListener('backButton', () => {
      // A ringing alarm ends only with its own buttons.
      const { ringing, early, openEarly } = useRingStore.getState();
      if (ringing) return;
      if (early !== null) {
        openEarly(null);
        return;
      }
      if (ROOTS.includes(pathname)) App.minimizeApp();
      else if (TABS.includes(pathname)) navigate('/', { replace: true });
      else goBack();
    });
    return () => {
      listener.then((handle) => handle.remove());
    };
  }, [goBack, navigate, pathname]);
}
